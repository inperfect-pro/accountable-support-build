import type { Feature } from '../../registry'
import { EditArticlePage, NewArticlePage } from './ArticleFormPage'
import { ArticleListPage } from './ArticleListPage'
import { ArticlePage } from './ArticlePage'
import './knowledge.css'

export const feature: Feature = {
  routes: [
    { path: '/articles', element: <ArticleListPage /> },
    { path: '/articles/new', element: <NewArticlePage /> },
    { path: '/articles/:id', element: <ArticlePage /> },
    { path: '/articles/:id/edit', element: <EditArticlePage /> },
  ],
  nav: { label: 'Knowledge base', to: '/articles', order: 2 },
}
