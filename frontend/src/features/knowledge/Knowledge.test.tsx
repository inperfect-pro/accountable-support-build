import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../App'
import { tickets } from '../tickets/testData'
import { searchArticles, type Article } from './data'
import { TicketArticles } from './TicketArticles'

const articles: Article[] = [
  {
    id: 1,
    title: 'Wi-Fi keeps dropping',
    category: 'Network',
    body: 'Restart the access point.',
    updated_at: '2030-03-01T09:00:00Z',
  },
  {
    id: 2,
    title: 'Fixing double bookings',
    category: 'Booking system',
    body: 'Check the calendar sync.',
    updated_at: '2030-03-01T09:00:00Z',
  },
]

/** A stand-in for the API, which remembers the links made. */
function open(page: ReactNode, path = '/') {
  const linked = new Set<number>()
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const link = url.match(/^\/api\/tickets\/1001\/articles\/(\d+)$/)
    if (link) {
      if (init?.method === 'PUT') linked.add(Number(link[1]))
      else linked.delete(Number(link[1]))
      return new Response(null, { status: 204 })
    }
    if (url === '/api/tickets/1001/articles')
      return Response.json(articles.filter((a) => linked.has(a.id)))
    if (url === '/api/articles' && init?.method === 'GET') return Response.json(articles)
    return Response.json({ ...articles[0], tickets: [tickets[0]] })
  })
  vi.stubGlobal('fetch', fetch)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
    </QueryClientProvider>,
  )
  return fetch
}

describe('searching articles', () => {
  it('needs every word, in the title, category or body', () => {
    expect(searchArticles(articles, 'network restart').map((a) => a.id)).toEqual([1])
    expect(searchArticles(articles, 'network calendar')).toEqual([])
    expect(searchArticles(articles, '  ')).toHaveLength(2)
  })
})

describe('the knowledge base', () => {
  it('is in the navigation, and searches its articles', async () => {
    const user = userEvent.setup()
    open(<App />, '/articles')

    expect(await screen.findByText('2 articles')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Knowledge base' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Search articles'), 'calendar')
    expect(screen.getByText('1 of 2 articles')).toBeInTheDocument()
    expect(screen.queryByText('Wi-Fi keeps dropping')).not.toBeInTheDocument()
  })

  it('shows an article with its linked tickets', async () => {
    open(<App />, '/articles/1')

    const linked = await screen.findByRole('region', { name: 'Linked tickets' })
    expect(within(linked).getByRole('link', { name: 'Printer offline' })).toHaveAttribute(
      'href',
      '/tickets/1001',
    )
  })

  it('edits an article and sends the changes', async () => {
    const user = userEvent.setup()
    const fetch = open(<App />, '/articles/1/edit')

    const title = await screen.findByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Wi-Fi drops')
    await user.click(screen.getByRole('button', { name: 'Save article' }))

    await screen.findByRole('region', { name: 'Linked tickets' })
    const [url, init] = fetch.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(url).toBe('/api/articles/1')
    expect(JSON.parse(init!.body as string)).toEqual({
      title: 'Wi-Fi drops',
      category: 'Network',
      body: 'Restart the access point.',
    })
  })
})

describe('the articles on a ticket', () => {
  it('searches, links and unlinks', async () => {
    const user = userEvent.setup()
    open(<TicketArticles ticketNumber={1001} />)
    const list = () => screen.getByRole('list', { name: 'Linked articles' })

    expect(await screen.findByText('No articles linked yet.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Search articles to link'), 'wi-fi')
    await user.click(await screen.findByRole('button', { name: 'Link Wi-Fi keeps dropping' }))

    expect(await within(list()).findByRole('link', { name: 'Wi-Fi keeps dropping' })).toBeVisible()
    expect(screen.getByText('No other articles match.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Unlink Wi-Fi keeps dropping' }))
    expect(await screen.findByText('No articles linked yet.')).toBeInTheDocument()
  })
})
