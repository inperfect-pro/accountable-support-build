import type { Feature } from '../../registry'
import { NewTicketPage } from './NewTicketPage'
import { TicketListPage } from './TicketListPage'

export const feature: Feature = {
  routes: [
    { path: '/', element: <TicketListPage /> },
    { path: '/tickets/new', element: <NewTicketPage /> },
  ],
  nav: { label: 'Tickets', to: '/', order: 1 },
}
