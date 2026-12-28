import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../App'
import type { TicketDetail } from '../../types'
import { options, tickets } from './testData'

const [amara, jordan] = options.team

function event(id: number, changes: Partial<TicketDetail['events'][number]>) {
  return {
    id,
    kind: 'customer_message' as const,
    author: null,
    body: null,
    old_value: null,
    new_value: null,
    created_at: `2030-03-02T1${id}:00:00Z`,
    ...changes,
  }
}

const detail: TicketDetail = {
  ...tickets[1],
  contact_email: 'elena@lantern.example',
  events: [
    event(1, { body: 'Bookings are failing.' }),
    event(2, { kind: 'assignee_change', new_value: jordan.name }),
    event(3, { kind: 'reply', author: jordan, body: 'Looking now.' }),
    event(4, { kind: 'note', author: jordan, body: 'Certificate has expired.' }),
    event(5, {
      kind: 'status_change',
      author: jordan,
      old_value: 'New',
      new_value: 'Open',
    }),
  ],
}

/** Opens a ticket. Anything sent is answered with the ticket as `after`. */
function open(ticket: TicketDetail = detail, after: TicketDetail = ticket) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/options') return Response.json(options)
    if (url.endsWith('/articles')) return Response.json([])
    if (url === '/api/tickets') return Response.json(tickets)
    if (url === '/api/tickets/9999') return new Response(null, { status: 404 })
    return Response.json(init?.method === 'GET' ? ticket : after)
  })
  vi.stubGlobal('fetch', fetch)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/tickets/${ticket.number}`]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const sent = () =>
    fetch.mock.calls
      .filter(([, init]) => init?.method !== 'GET')
      .map(([url, init]) => [init!.method, url, JSON.parse(init!.body as string)])
  return sent
}

const entries = () =>
  within(screen.getByRole('list', { name: 'Conversation' })).getAllByRole('listitem')

describe('a ticket', () => {
  it('has the help articles panel', async () => {
    open()

    const panel = await screen.findByRole('region', { name: 'Help articles' })
    expect(await within(panel).findByText('No articles linked yet.')).toBeInTheDocument()
  })

  it('shows the conversation in order, with notes and changes set apart', async () => {
    open()

    expect(await screen.findByRole('heading', { name: 'Cannot take bookings' })).toBeInTheDocument()
    const [first, assigned, reply, note, status] = entries()
    expect(first).toHaveTextContent('Elena Petrova')
    expect(first).toHaveTextContent('Bookings are failing.')
    expect(assigned).toHaveTextContent('Assignee changed from Unassigned to Jordan Blake')
    expect(reply).toHaveTextContent('Jordan Blake replied')
    expect(note).toHaveTextContent('Only the team sees this')
    expect(note).toHaveClass('entry-note')
    expect(status).toHaveTextContent('Status changed from New to Open by Jordan Blake')
  })

  it('shows how each SLA target stands', async () => {
    // #1002 was raised at 09:00 the day before, with its reply due at 17:00.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime('2030-03-03T06:00:00Z')
    open({ ...detail, first_replied_at: '2030-03-02T13:00:00Z' })

    const sla = await screen.findByRole('region', { name: 'SLA targets' })

    expect(sla).toHaveTextContent('ReplyMetSolve3h left')
    vi.useRealTimers()
  })

  it.each([
    ['Reply', 'reply', 'Send reply'],
    ['Internal note', 'note', 'Add note'],
    ['Customer’s answer', 'customer_message', 'Record answer'],
  ])('sends what is written as: %s', async (choice, kind, button) => {
    const user = userEvent.setup()
    const after = { ...detail, events: [...detail.events, event(6, { body: 'Just sent' })] }
    const sent = open(detail, after)

    await user.click(await screen.findByRole('radio', { name: choice }))
    await user.type(screen.getByLabelText('Message'), 'Hello')
    await user.click(screen.getByRole('button', { name: button }))

    expect(await screen.findByText('Just sent')).toBeInTheDocument()
    expect(screen.getByLabelText('Message')).toHaveValue('')
    expect(sent()).toEqual([['POST', '/api/tickets/1002/messages', { kind, body: 'Hello' }]])
  })

  it('changes the status, priority and assignee', async () => {
    const user = userEvent.setup()
    const sent = open()

    await user.selectOptions(await screen.findByLabelText('Status'), 'Solved')
    await user.selectOptions(screen.getByLabelText('Priority'), 'High')
    await user.selectOptions(screen.getByLabelText('Assignee'), String(amara.id))
    await user.selectOptions(screen.getByLabelText('Assignee'), '')

    const url = '/api/tickets/1002'
    await vi.waitFor(() => expect(sent()).toHaveLength(4))
    expect(sent()).toEqual([
      ['PATCH', url, { status: 'Solved' }],
      ['PATCH', url, { priority: 'High' }],
      ['PATCH', url, { assignee_id: amara.id }],
      ['PATCH', url, { assignee_id: null }],
    ])
  })

  it('asks for an assignee before the team writes, but records the customer', async () => {
    const user = userEvent.setup()
    open({ ...detail, assignee: null })

    await user.type(await screen.findByLabelText('Message'), 'Hello')
    expect(screen.getByText(/Choose an assignee/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send reply' })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'Customer’s answer' }))
    expect(screen.getByRole('button', { name: 'Record answer' })).toBeEnabled()
  })

  it('shows the customer’s rating', async () => {
    const rating = { score: 2, comment: 'Took too long.', created_at: '2030-03-02T09:00:00Z' }
    open({ ...detail, status: 'Solved', rating, rating_token: 'abc' })

    const panel = await screen.findByRole('region', { name: 'Satisfaction' })
    expect(panel).toHaveTextContent('2 / 5')
    expect(panel).toHaveTextContent('Took too long.')
    expect(within(panel).queryByRole('link')).not.toBeInTheDocument()
  })

  it('links a solved, unrated ticket to its satisfaction page', async () => {
    open({ ...detail, status: 'Solved', rating_token: 'abc' })

    const panel = await screen.findByRole('region', { name: 'Satisfaction' })
    expect(within(panel).getByRole('link')).toHaveAttribute('href', '/satisfaction/abc')
  })

  it('has nothing on satisfaction until it is solved', async () => {
    open()

    await screen.findByRole('list', { name: 'Conversation' })
    expect(screen.queryByRole('region', { name: 'Satisfaction' })).not.toBeInTheDocument()
  })

  it('says when there is no such ticket', async () => {
    open({ ...detail, number: 9999 })

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded')
  })

  it('opens from the list', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('link', { name: 'Tickets' }))

    await user.click(await screen.findByRole('link', { name: 'Cannot take bookings' }))

    expect(await screen.findByRole('list', { name: 'Conversation' })).toBeInTheDocument()
  })
})
