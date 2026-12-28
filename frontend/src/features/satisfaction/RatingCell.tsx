import type { Ticket } from '../../types'

/** A ticket's rating, or the customer's link while a solved ticket has none. */
export function RatingCell({ ticket }: { ticket: Ticket }) {
  const { rating, rating_token: token, number } = ticket
  if (rating) {
    return (
      <>
        <span className="mono">{rating.score} / 5</span>
        {rating.comment && (
          <span className="secondary rating-comment" title={rating.comment}>
            {rating.comment}
          </span>
        )}
      </>
    )
  }
  if (!token) return null
  return (
    // A new tab, so the team keeps their place in the list.
    <a
      href={`/satisfaction/${token}`}
      target="_blank"
      rel="noreferrer"
      aria-label={`Rating link for ticket #${number}`}
    >
      Rating link
    </a>
  )
}
