import { Field } from '../../components/Field'
import { formatDateTime } from '../../format'
import type { Options, Priority, Status, TicketDetail } from '../../types'
import { useTicketAction } from './useTicketAction'

type Changes = { status?: Status; priority?: Priority; assignee_id?: number | null }

export function TicketDetails({ ticket, options }: { ticket: TicketDetail; options: Options }) {
  const change = useTicketAction<Changes>(ticket.number, '', 'PATCH')
  const when = (at: string | null) => (at ? formatDateTime(at) : 'Not yet')

  return (
    <>
      <section className="panel details" aria-label="Ticket details">
        <Field label="Status">
          {(id) => (
            <select
              id={id}
              value={ticket.status}
              onChange={(e) => change.mutate({ status: e.target.value as Status })}
            >
              {options.statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Priority">
          {(id) => (
            <select
              id={id}
              value={ticket.priority}
              onChange={(e) => change.mutate({ priority: e.target.value as Priority })}
            >
              {options.priorities.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Assignee">
          {(id) => (
            <select
              id={id}
              value={ticket.assignee?.id ?? ''}
              onChange={(e) =>
                change.mutate({ assignee_id: e.target.value ? Number(e.target.value) : null })
              }
            >
              <option value="">Unassigned</option>
              {options.team.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        {change.isError && <p role="alert">{change.error.message}</p>}
      </section>
      <section className="panel details" aria-label="Customer and dates">
        <dl>
          <div>
            <dt>Customer</dt>
            <dd>
              {ticket.contact.name}, {ticket.organization.name}
              <span className="secondary">{ticket.contact_email}</span>
            </dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd className="mono">{formatDateTime(ticket.created_at)}</dd>
          </div>
          <div>
            <dt>First answered</dt>
            <dd className="mono">{when(ticket.first_replied_at)}</dd>
          </div>
          <div>
            <dt>Solved</dt>
            <dd className="mono">{when(ticket.solved_at)}</dd>
          </div>
        </dl>
      </section>
    </>
  )
}
