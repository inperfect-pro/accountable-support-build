import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api'
import { Field } from '../../components/Field'
import { useArticle, useArticles, type ArticleDetail } from './data'

export function NewArticlePage() {
  return <ArticleForm />
}

export function EditArticlePage() {
  const { id = '' } = useParams()
  const article = useArticle(id)

  if (article.isError) return <p role="alert">The article could not be loaded.</p>
  // Wait for a fresh copy, so an old one is never edited and saved over it.
  if (!article.isFetchedAfterMount) return <p>Loading…</p>
  return <ArticleForm article={article.data} />
}

function ArticleForm({ article }: { article?: ArticleDetail }) {
  const articles = useArticles()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const save = useMutation({
    mutationFn: (text: object) =>
      article
        ? api<ArticleDetail>(`/articles/${article.id}`, text, 'PUT')
        : api<ArticleDetail>('/articles', text),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['articles'] })
      navigate(`/articles/${saved.id}`)
    },
  })
  const categories = [...new Set(articles.data?.map((a) => a.category))]

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({
      title: form.get('title'),
      category: form.get('category'),
      body: form.get('body'),
    })
  }

  // `pattern` stops text that is only spaces, which the server would refuse.
  return (
    <>
      <header className="page-header">
        <h1>{article ? 'Edit article' : 'New article'}</h1>
      </header>
      <form className="panel form article-form" onSubmit={submit}>
        <Field label="Title">
          {(id) => (
            <input
              id={id}
              name="title"
              required
              maxLength={200}
              pattern=".*\S.*"
              defaultValue={article?.title}
            />
          )}
        </Field>
        <Field label="Category">
          {(id) => (
            <>
              <input
                id={id}
                name="category"
                required
                maxLength={60}
                pattern=".*\S.*"
                list={`${id}-list`}
                defaultValue={article?.category}
              />
              <datalist id={`${id}-list`}>
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Body">
          {(id) => (
            <textarea
              id={id}
              name="body"
              required
              maxLength={20000}
              rows={14}
              defaultValue={article?.body}
              onChange={(e) =>
                e.target.setCustomValidity(e.target.value.trim() ? '' : 'Enter the text.')
              }
            />
          )}
        </Field>
        {save.isError && <p role="alert">{save.error.message}</p>}
        <div className="actions">
          <button type="submit" className="button" disabled={save.isPending}>
            Save article
          </button>
          <Link to={article ? `/articles/${article.id}` : '/articles'}>Cancel</Link>
        </div>
      </form>
    </>
  )
}
