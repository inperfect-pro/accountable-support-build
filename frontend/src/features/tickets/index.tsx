import type { Feature } from '../../registry'
import { NewTicketPage } from './NewTicketPage'
import { TicketListPage } from './TicketListPage'
import { TicketPage } from './TicketPage'

export const feature: Feature = {
  routes: [
    { path: '/', element: <TicketListPage /> },
    { path: '/tickets/new', element: <NewTicketPage /> },
    { path: '/tickets/:number', element: <TicketPage /> },
  ],
  nav: { label: 'Tickets', to: '/', order: 1 },
}
