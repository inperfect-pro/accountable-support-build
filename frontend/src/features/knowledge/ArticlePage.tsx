import { Link, useParams } from 'react-router'
import { StatusPill } from '../../components/Pill'
import { formatDateTime } from '../../format'
import { useArticle } from './data'

export function ArticlePage() {
  const { id = '' } = useParams()
  const article = useArticle(id)

  if (article.isError) return <p role="alert">The article could not be loaded.</p>
  if (!article.data) return <p>Loading…</p>
  const { title, category, body, updated_at, tickets } = article.data

  return (
    <>
      <p className="article-back">
        <Link to="/articles">Knowledge base</Link>
      </p>
      <header className="page-header">
        <h1>{title}</h1>
        <Link to={`/articles/${id}/edit`} className="button">
          Edit article
        </Link>
      </header>
      <article className="panel article-body">
        <p className="secondary">
          {category}. Updated {formatDateTime(updated_at)}
        </p>
        <p className="article-text">{body}</p>
      </article>

      <section className="panel article-tickets" aria-labelledby="linked-tickets">
        <h2 id="linked-tickets">Linked tickets</h2>
        {tickets.length === 0 ? (
          <p className="secondary">No tickets are linked to this article.</p>
        ) : (
          <ul>
            {tickets.map((ticket) => (
              <li key={ticket.number}>
                <span className="mono">#{ticket.number}</span>
                <span>
                  <Link to={`/tickets/${ticket.number}`}>
                    <strong>{ticket.subject}</strong>
                  </Link>
                  <span className="secondary">{ticket.organization.name}</span>
                </span>
                <StatusPill status={ticket.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
