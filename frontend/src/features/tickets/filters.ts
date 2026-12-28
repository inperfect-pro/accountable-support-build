import type { Ticket } from '../../types'
import { columns } from './columns'

/** The list's search, filters and sort. They live in the page address. */
export interface ListState {
  q: string
  status: string
  priority: string
  organization: string
  /** A team member's id, or "none" for unassigned. */
  assignee: string
  sort: string
  direction: 'asc' | 'desc'
}

export const FILTER_KEYS = ['q', 'status', 'priority', 'organization', 'assignee'] as const

export function readListState(params: URLSearchParams): ListState {
  return {
    q: params.get('q') ?? '',
    status: params.get('status') ?? '',
    priority: params.get('priority') ?? '',
    organization: params.get('organization') ?? '',
    assignee: params.get('assignee') ?? '',
    sort: params.get('sort') ?? 'created',
    direction: params.get('direction') === 'asc' ? 'asc' : 'desc',
  }
}

function matches(ticket: Ticket, state: ListState): boolean {
  const q = state.q.trim().toLowerCase()
  const searched = [ticket.subject, ticket.organization.name, ticket.contact.name]
  return (
    (!q || searched.some((text) => text.toLowerCase().includes(q))) &&
    (!state.status || ticket.status === state.status) &&
    (!state.priority || ticket.priority === state.priority) &&
    (!state.organization || String(ticket.organization.id) === state.organization) &&
    (!state.assignee || String(ticket.assignee?.id ?? 'none') === state.assignee)
  )
}

export function selectTickets(tickets: Ticket[], state: ListState): Ticket[] {
  const column = columns.find((c) => c.key === state.sort) ?? columns[0]
  const sign = state.direction === 'asc' ? 1 : -1
  return tickets
    .filter((ticket) => matches(ticket, state))
    .sort((a, b) => {
      const [x, y] = [column.value(a), column.value(b)]
      const order =
        typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
      return order * sign || b.number - a.number
    })
}
