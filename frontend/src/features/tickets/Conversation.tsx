import { formatDateTime } from '../../format'
import type { TicketDetail, TicketEvent } from '../../types'

const CHANGED = {
  status_change: 'Status',
  priority_change: 'Priority',
  assignee_change: 'Assignee',
} as const

function Time({ at }: { at: string }) {
  return (
    <time className="mono" dateTime={at}>
      {formatDateTime(at)}
    </time>
  )
}

function Entry({ event, contact }: { event: TicketEvent; contact: string }) {
  const { kind, author } = event
  if (kind === 'status_change' || kind === 'priority_change' || kind === 'assignee_change') {
    return (
      <li className="entry entry-change">
        <div className="entry-head">
          <span>
            {CHANGED[kind]} changed from {event.old_value ?? 'Unassigned'} to{' '}
            {event.new_value ?? 'Unassigned'}
            {author && ` by ${author.name}`}
          </span>
          <Time at={event.created_at} />
        </div>
      </li>
    )
  }
  return (
    <li className={`entry panel entry-${kind.replace('_', '-')}`}>
      <div className="entry-head">
        <strong>{author?.name ?? contact}</strong>{' '}
        <span>
          {kind === 'reply' && 'replied'}
          {kind === 'note' && 'Internal note. Only the team sees this'}
          {kind === 'customer_message' && 'Customer'}
        </span>
        <Time at={event.created_at} />
      </div>
      <p className="entry-body">{event.body}</p>
    </li>
  )
}

export function Conversation({ ticket }: { ticket: TicketDetail }) {
  return (
    <ol className="conversation" aria-label="Conversation">
      {ticket.events.map((event) => (
        <Entry key={event.id} event={event} contact={ticket.contact.name} />
      ))}
    </ol>
  )
}
