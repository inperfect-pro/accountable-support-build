import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../App'
import { options, tickets } from './testData'

/** The whole app, with the API answered from the test data. */
function open(path: string, listed = tickets) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST')
      return Response.json({ ...tickets[2], number: 1004 }, { status: 201 })
    return Response.json(url === '/api/options' ? options : listed)
  })
  vi.stubGlobal('fetch', fetch)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetch
}

const rows = () => screen.getAllByRole('row').slice(1)

describe('the ticket list', () => {
  it('lands on every ticket', async () => {
    open('/')

    expect(await screen.findByText('3 tickets')).toBeInTheDocument()
    expect(rows()).toHaveLength(3)
  })

  it('narrows as you search and filter, and clears again', async () => {
    const user = userEvent.setup()
    open('/')

    await user.type(await screen.findByLabelText('Search'), 'lantern')
    expect(screen.getByText('1 of 3 tickets')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Status'), 'Solved')
    expect(screen.getByText('No tickets match.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(rows()).toHaveLength(3)
  })

  it('sorts by a column, then the other way round', async () => {
    const user = userEvent.setup()
    open('/')
    const header = await screen.findByRole('button', { name: 'Number' })

    await user.click(header)
    expect(within(rows()[0]).getByText('#1003')).toBeInTheDocument()
    await user.click(header)
    expect(within(rows()[0]).getByText('#1001')).toBeInTheDocument()
  })
})

describe('SLA targets in the list', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  // #1001 was solved in time, #1002 is past its reply target and #1003 is new.
  const atNoon = () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime('2030-03-03T12:00:00Z')
  }

  it('shows how each target stands', async () => {
    atNoon()
    open('/?sort=number&direction=asc')
    await screen.findByText('3 tickets')

    expect(rows()[0]).toHaveTextContent('ReplyMetSolveMet')
    expect(rows()[1]).toHaveTextContent('ReplyBreached by 19h')
    expect(rows()[2]).toHaveTextContent('Reply5h leftSolve21h left')
  })

  it('filters to breached tickets', async () => {
    atNoon()
    const user = userEvent.setup()
    open('/')

    await user.selectOptions(await screen.findByLabelText('SLA'), 'Breached')

    expect(screen.getByText('1 of 3 tickets')).toBeInTheDocument()
    expect(within(rows()[0]).getByText('#1002')).toBeInTheDocument()
  })

  it('sorts the most urgent first, then finished tickets', async () => {
    atNoon()
    const user = userEvent.setup()
    open('/')

    await user.click(await screen.findByRole('button', { name: 'SLA' }))

    const numbers = rows().map((row) => within(row).getByText(/^#/).textContent)
    expect(numbers).toEqual(['#1002', '#1003', '#1001'])
  })
})

describe('ratings in the list', () => {
  it('shows the score and comment of a rated ticket', async () => {
    open('/')

    expect(await screen.findByText('4 / 5')).toBeInTheDocument()
    expect(screen.getByText('All working now.')).toBeInTheDocument()
  })

  it('links a solved, unrated ticket to its satisfaction page', async () => {
    const solved = { ...tickets[0], rating: null }
    open('/', [solved])

    const link = await screen.findByRole('link', { name: `Rating link for ticket #1001` })
    expect(link).toHaveAttribute('href', '/satisfaction/abc')
  })
})

describe('adding a ticket', () => {
  it('sends the form and returns to the list', async () => {
    const user = userEvent.setup()
    const fetch = open('/tickets/new')

    await user.selectOptions(await screen.findByLabelText('Customer'), '1')
    await user.type(screen.getByLabelText('Subject'), 'Till is frozen')
    await user.type(screen.getByLabelText('What the customer said'), 'It stopped.')
    await user.click(screen.getByRole('button', { name: 'Add ticket' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Ticket #1004 added.')
    const [, init] = fetch.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(init!.body as string)).toEqual({
      contact_id: 1,
      subject: 'Till is frozen',
      message: 'It stopped.',
      priority: 'Normal',
      assignee_id: null,
    })
  })
})
