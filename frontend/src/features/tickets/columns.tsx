import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { PriorityPill, StatusPill } from '../../components/Pill'
import { SlaTargets } from '../../components/SlaTargets'
import { RatingCell } from '../satisfaction/RatingCell'
import { formatDateTime } from '../../format'
import type { Ticket } from '../../types'

export interface Column {
  key: string
  label: string
  /** What the column sorts by. */
  value: (ticket: Ticket) => string | number
  cell: (ticket: Ticket, now: number) => ReactNode
  /** Sort high to low on the first click. */
  descendingFirst?: boolean
}

const PRIORITY_RANK = { Low: 1, Normal: 2, High: 3, Urgent: 4 }
const STATUS_RANK = { New: 1, Open: 2, 'Waiting on customer': 3, Solved: 4 }

export const columns: Column[] = [
  {
    key: 'number',
    label: 'Number',
    value: (t) => t.number,
    cell: (t) => <span className="mono">#{t.number}</span>,
    descendingFirst: true,
  },
  {
    key: 'subject',
    label: 'Subject',
    value: (t) => t.subject,
    cell: (t) => (
      <Link to={`/tickets/${t.number}`} className="subject">
        {t.subject}
      </Link>
    ),
  },
  {
    key: 'customer',
    label: 'Customer',
    value: (t) => `${t.organization.name} ${t.contact.name}`,
    cell: (t) => (
      <>
        {t.organization.name}
        <span className="secondary">{t.contact.name}</span>
      </>
    ),
  },
  {
    key: 'priority',
    label: 'Priority',
    value: (t) => PRIORITY_RANK[t.priority],
    cell: (t) => <PriorityPill priority={t.priority} />,
    descendingFirst: true,
  },
  {
    key: 'status',
    label: 'Status',
    value: (t) => STATUS_RANK[t.status],
    cell: (t) => <StatusPill status={t.status} />,
  },
  {
    key: 'sla',
    label: 'SLA',
    // The earliest target still running, so the most urgent sorts first.
    value: (t) => {
      if (t.solved_at) return Number.MAX_SAFE_INTEGER
      return Date.parse(t.first_replied_at ? t.solve_due_at : t.first_reply_due_at)
    },
    cell: (t, now) => <SlaTargets ticket={t} now={now} />,
  },
  {
    key: 'assignee',
    label: 'Assignee',
    // Unassigned sorts first, so tickets needing an owner are easy to find.
    value: (t) => t.assignee?.name ?? '',
    cell: (t) => t.assignee?.name ?? <span className="secondary">Unassigned</span>,
  },
  {
    key: 'created',
    label: 'Created',
    value: (t) => Date.parse(t.created_at),
    cell: (t) => <span className="mono">{formatDateTime(t.created_at)}</span>,
    descendingFirst: true,
  },
  {
    key: 'rating',
    label: 'Rating',
    // Unrated sorts below the lowest score.
    value: (t) => t.rating?.score ?? 0,
    cell: (t) => <RatingCell ticket={t} />,
    descendingFirst: true,
  },
]
