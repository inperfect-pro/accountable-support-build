import type { Feature } from '../../registry'
import { DashboardPage } from './DashboardPage'

export const feature: Feature = {
  routes: [{ path: '/dashboard', element: <DashboardPage /> }],
  nav: { label: 'Dashboard', to: '/dashboard', order: 3 },
}
