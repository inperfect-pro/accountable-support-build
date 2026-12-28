import { targets } from '../sla'
import type { Ticket } from '../types'

/** Both targets of a ticket, with the time left or how each turned out. */
export function SlaTargets({ ticket, now }: { ticket: Ticket; now: number }) {
  return (
    <span className="sla">
      {targets(ticket, now).map((target) => (
        <span key={target.label} className="sla-target">
          <span className="sla-label">{target.label}</span>
          <span className={`sla-${target.state}`}>{target.text}</span>
        </span>
      ))}
    </span>
  )
}
