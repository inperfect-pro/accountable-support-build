import { Link, useParams } from 'react-router'
import { PriorityPill, StatusPill } from '../../components/Pill'
import { SlaTargets } from '../../components/SlaTargets'
import { useOptions, useTicket } from '../../queries'
import { TicketArticles } from '../knowledge/TicketArticles'
import { useNow } from '../../sla'
import { TicketSatisfaction } from '../satisfaction/TicketSatisfaction'
import { Composer } from './Composer'
import { Conversation } from './Conversation'
import { TicketDetails } from './TicketDetails'

export function TicketPage() {
  const number = Number(useParams().number)
  const ticket = useTicket(number)
  const options = useOptions()
  const now = useNow()

  if (ticket.isError || options.isError) {
    return (
      <>
        <p role="alert">The ticket could not be loaded. It may not exist.</p>
        <p>
          <Link to="/">Go to the tickets</Link>
        </p>
      </>
    )
  }
  if (!ticket.data || !options.data) return <p>Loading ticket…</p>

  // Keyed by number, so a half-written message never follows you to another ticket.
  return (
    <div key={number}>
      <header className="ticket-header">
        <Link to="/">All tickets</Link>
        <h1>{ticket.data.subject}</h1>
        <div className="pills">
          <span className="mono">#{ticket.data.number}</span>
          <StatusPill status={ticket.data.status} />
          <PriorityPill priority={ticket.data.priority} />
        </div>
      </header>
      <div className="ticket">
        <div className="ticket-main">
          <Conversation ticket={ticket.data} />
          <Composer ticket={ticket.data} />
        </div>
        <aside className="ticket-side">
          <section className="panel details" aria-label="SLA targets">
            <SlaTargets ticket={ticket.data} now={now} />
          </section>
          <TicketDetails ticket={ticket.data} options={options.data} />
          <TicketSatisfaction ticket={ticket.data} />
          <TicketArticles ticketNumber={number} />
        </aside>
      </div>
    </div>
  )
}
