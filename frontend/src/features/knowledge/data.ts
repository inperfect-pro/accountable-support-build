import { useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { Ticket } from '../../types'

export interface Article {
  id: number
  title: string
  category: string
  body: string
  updated_at: string
}

export interface ArticleDetail extends Article {
  tickets: Ticket[]
}

export function useArticles() {
  return useQuery({ queryKey: ['articles'], queryFn: () => api<Article[]>('/articles') })
}

export function useArticle(id: string) {
  return useQuery({
    queryKey: ['articles', id],
    queryFn: () => api<ArticleDetail>(`/articles/${id}`),
  })
}

/** The articles that have every searched word in the title, category or body. */
export function searchArticles(articles: Article[], search: string): Article[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return articles.filter((article) => {
    const text = `${article.title} ${article.category} ${article.body}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}
