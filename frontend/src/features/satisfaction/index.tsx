import type { Feature } from '../../registry'
import { SatisfactionPage } from './SatisfactionPage'
import './satisfaction.css'

export const feature: Feature = {
  bareRoutes: [{ path: '/satisfaction/:token', element: <SatisfactionPage /> }],
}
