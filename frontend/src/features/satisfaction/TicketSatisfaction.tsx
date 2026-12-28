import type { Ticket } from '../../types'

/** The panel on a ticket: the customer's rating, or their link while there is none. */
export function TicketSatisfaction({ ticket }: { ticket: Ticket }) {
  const { rating, rating_token: token } = ticket
  if (!rating && !token) return null

  return (
    <section className="panel ticket-satisfaction" aria-label="Satisfaction">
      <h2>Satisfaction</h2>
      {rating ? (
        <>
          <p className="mono">{rating.score} / 5</p>
          {rating.comment && <p>{rating.comment}</p>}
        </>
      ) : (
        <p>
          Not rated yet.{' '}
          <a href={`/satisfaction/${token}`} target="_blank" rel="noreferrer">
            Customer’s rating link
          </a>
        </p>
      )}
    </section>
  )
}
