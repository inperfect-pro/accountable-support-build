import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../App'
import type { RatingPage } from '../../types'

const unrated: RatingPage = {
  number: 1001,
  subject: 'Printer offline',
  contact_name: 'Sam Carter',
  solved: true,
  rating: null,
}

/** The whole app at a satisfaction link, with the API answering with `page`. */
function open(page: RatingPage | null) {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
    if (!page) return new Response(null, { status: 404 })
    if (init?.method !== 'POST') return Response.json(page)
    const sent = JSON.parse(init.body as string)
    const rating = { ...sent, created_at: '2030-03-02T09:00:00Z' }
    return Response.json({ ...page, rating }, { status: 201 })
  })
  vi.stubGlobal('fetch', fetch)
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/satisfaction/abc']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetch
}

describe('the satisfaction page', () => {
  it('shows the ticket without the team’s navigation', async () => {
    open(unrated)

    expect(await screen.findByText('Printer offline')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('sends a score and comment, then says thank you', async () => {
    const user = userEvent.setup()
    const fetch = open(unrated)

    await user.click(await screen.findByRole('radio', { name: /4/ }))
    await user.type(screen.getByLabelText('Comment (optional)'), 'All good')
    await user.click(screen.getByRole('button', { name: 'Send rating' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Thank you')
    const [url, init] = fetch.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(url).toBe('/api/satisfaction/abc')
    expect(JSON.parse(init!.body as string)).toEqual({ score: 4, comment: 'All good' })
  })

  it('shows a rating already given, with no form', async () => {
    const rating = { score: 2, comment: 'Slow', created_at: '2030-03-02T09:00:00Z' }
    open({ ...unrated, rating })

    expect(await screen.findByRole('status')).toHaveTextContent('2 out of 5')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('asks for no rating until the ticket is solved', async () => {
    open({ ...unrated, solved: false })

    expect(await screen.findByText(/not solved yet/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says when the link does not work', async () => {
    open(null)

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be opened')
  })
})
