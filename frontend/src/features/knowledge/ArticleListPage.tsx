import { Link, useSearchParams } from 'react-router'
import { Field } from '../../components/Field'
import { searchArticles, useArticles } from './data'

export function ArticleListPage() {
  const articles = useArticles()
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''

  if (articles.isError) {
    return <p role="alert">The articles could not be loaded. Check that Support is still running.</p>
  }
  if (!articles.data) return <p>Loading articles…</p>

  const shown = searchArticles(articles.data, search)
  const categories = [...new Set(shown.map((article) => article.category))]

  return (
    <>
      <header className="page-header">
        <h1>Knowledge base</h1>
        <Link to="/articles/new" className="button">
          New article
        </Link>
      </header>

      <section className="panel article-search" aria-label="Search">
        <Field label="Search articles">
          {(id) => (
            <input
              id={id}
              type="search"
              placeholder="Title, category or text"
              value={search}
              onChange={(e) =>
                setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })
              }
            />
          )}
        </Field>
      </section>

      <div className="count">
        <span aria-live="polite">
          {search
            ? `${shown.length} of ${articles.data.length} articles`
            : `${shown.length} articles`}
        </span>
      </div>

      {categories.map((category) => (
        <section key={category} className="article-group">
          <h2>{category}</h2>
          <ul className="article-cards">
            {shown
              .filter((article) => article.category === category)
              .map((article) => (
                <li key={article.id}>
                  <Link to={`/articles/${article.id}`} className="panel article-card">
                    <strong>{article.title}</strong>
                    <span className="secondary">{article.body}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {shown.length === 0 && <p className="panel empty">No articles match.</p>}
    </>
  )
}
