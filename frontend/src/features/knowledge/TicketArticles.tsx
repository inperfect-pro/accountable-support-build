import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../api'
import { Field } from '../../components/Field'
import { searchArticles, useArticles, type Article } from './data'
import './knowledge.css'

/** The panel on a ticket: its linked articles, and a search to link another. */
export function TicketArticles({ ticketNumber }: { ticketNumber: number }) {
  const path = `/tickets/${ticketNumber}/articles`
  const linked = useQuery({
    queryKey: ['ticket-articles', ticketNumber],
    queryFn: () => api<Article[]>(path),
  })
  const articles = useArticles()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const change = useMutation({
    mutationFn: ({ id, method }: { id: number; method: 'PUT' | 'DELETE' }) =>
      api<void>(`${path}/${id}`, undefined, method),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ticket-articles', ticketNumber] }),
        // Each article lists its linked tickets.
        queryClient.invalidateQueries({ queryKey: ['articles'] }),
      ]),
  })

  const linkedIds = new Set(linked.data?.map((article) => article.id))
  const matches = search.trim()
    ? searchArticles(articles.data ?? [], search).filter((article) => !linkedIds.has(article.id))
    : []

  return (
    <section className="panel ticket-articles" aria-label="Help articles">
      <h2>Help articles</h2>
      {(linked.isError || articles.isError) && (
        <p role="alert">The articles could not be loaded.</p>
      )}
      {change.isError && <p role="alert">{change.error.message}</p>}
      {linked.data?.length === 0 && <p className="secondary">No articles linked yet.</p>}
      <ul aria-label="Linked articles">
        {linked.data?.map((article) => (
          <li key={article.id}>
            <Link to={`/articles/${article.id}`}>{article.title}</Link>
            <button
              type="button"
              className="link"
              aria-label={`Unlink ${article.title}`}
              disabled={change.isPending}
              onClick={() => change.mutate({ id: article.id, method: 'DELETE' })}
            >
              Unlink
            </button>
          </li>
        ))}
      </ul>
      <Field label="Search articles to link">
        {(id) => (
          <input id={id} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        )}
      </Field>
      {search.trim() && articles.data && matches.length === 0 && (
        <p className="secondary">No other articles match.</p>
      )}
      <ul aria-label="Search results">
        {matches.map((article) => (
          <li key={article.id}>
            <span>
              {article.title}
              <span className="secondary">{article.category}</span>
            </span>
            <button
              type="button"
              className="link"
              aria-label={`Link ${article.title}`}
              disabled={change.isPending}
              onClick={() => change.mutate({ id: article.id, method: 'PUT' })}
            >
              Link
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
