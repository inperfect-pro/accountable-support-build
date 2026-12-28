import { Link, useLocation, useSearchParams } from 'react-router'
import { Field } from '../../components/Field'
import { useOptions, useTickets } from '../../queries'
import { useNow } from '../../sla'
import { columns, type Column } from './columns'
import { FILTER_KEYS, readListState, selectTickets } from './filters'

export function TicketListPage() {
  const tickets = useTickets()
  const options = useOptions()
  const [params, setParams] = useSearchParams()
  const added = (useLocation().state as { added?: number } | null)?.added
  const state = readListState(params)
  const now = useNow()

  function change(changes: Record<string, string>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  function sortBy(column: Column) {
    const first = column.descendingFirst ? 'desc' : 'asc'
    const flipped = state.direction === 'asc' ? 'desc' : 'asc'
    change({ sort: column.key, direction: state.sort === column.key ? flipped : first })
  }

  if (tickets.isError || options.isError) {
    return <p role="alert">The tickets could not be loaded. Check that Support is still running.</p>
  }
  if (!tickets.data || !options.data) return <p>Loading tickets…</p>

  const shown = selectTickets(tickets.data, state, now)
  const filtered = FILTER_KEYS.some((key) => state[key])

  const filters = [
    {
      key: 'status',
      label: 'Status',
      choices: options.data.statuses.map((s) => [s, s]),
    },
    {
      key: 'priority',
      label: 'Priority',
      choices: options.data.priorities.map((p) => [p, p]),
    },
    {
      key: 'organization',
      label: 'Customer',
      choices: options.data.organizations.map((o) => [String(o.id), o.name]),
    },
    {
      key: 'assignee',
      label: 'Assignee',
      choices: [['none', 'Unassigned'], ...options.data.team.map((m) => [String(m.id), m.name])],
    },
    { key: 'sla', label: 'SLA', choices: [['breached', 'Breached']] },
  ] as const

  return (
    <>
      <header className="page-header">
        <h1>Tickets</h1>
        <Link to="/tickets/new" className="button">
          New ticket
        </Link>
      </header>

      {added && (
        <p role="status" className="notice">
          Ticket #{added} added.
        </p>
      )}

      <section className="panel toolbar" aria-label="Filters">
        <Field label="Search">
          {(id) => (
            <input
              id={id}
              type="search"
              placeholder="Subject or customer"
              value={state.q}
              onChange={(e) => change({ q: e.target.value })}
            />
          )}
        </Field>
        {filters.map((filter) => (
          <Field key={filter.key} label={filter.label}>
            {(id) => (
              <select
                id={id}
                value={state[filter.key]}
                onChange={(e) => change({ [filter.key]: e.target.value })}
              >
                <option value="">All</option>
                {filter.choices.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ))}
      </section>

      <div className="count">
        <span aria-live="polite">
          {filtered
            ? `${shown.length} of ${tickets.data.length} tickets`
            : `${shown.length} tickets`}
        </span>
        {filtered && (
          <button
            type="button"
            className="link"
            onClick={() => change(Object.fromEntries(FILTER_KEYS.map((key) => [key, ''])))}
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="panel table-panel">
        <table>
          <thead>
            <tr>
              {columns.map((column) => {
                const active = state.sort === column.key
                const direction = state.direction === 'asc' ? 'ascending' : 'descending'
                return (
                  <th key={column.key} aria-sort={active ? direction : undefined}>
                    <button type="button" onClick={() => sortBy(column)}>
                      {column.label}
                      <span aria-hidden="true">
                        {active ? (state.direction === 'asc' ? ' ↑' : ' ↓') : ''}
                      </span>
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((ticket) => (
              <tr key={ticket.number}>
                {columns.map((column) => (
                  <td key={column.key} className={`col-${column.key}`}>
                    {column.cell(ticket, now)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="empty">No tickets match.</p>}
      </div>
    </>
  )
}
