import type { RouteObject } from 'react-router'

/** What a folder in features/ exports, as `feature`, from its index.tsx. */
export interface Feature {
  routes?: RouteObject[]
  /** Pages shown without the team's sidebar, for customers. */
  bareRoutes?: RouteObject[]
  /** A link in the sidebar. Lower `order` comes first. */
  nav?: { label: string; to: string; order: number }
}

// Every folder in features/ is picked up, so a new feature only adds files.
const modules = import.meta.glob<{ feature: Feature }>('./features/*/index.tsx', { eager: true })
const features = Object.values(modules).map((module) => module.feature)

export const routes = features.flatMap((feature) => feature.routes ?? [])
export const bareRoutes = features.flatMap((feature) => feature.bareRoutes ?? [])
export const navigation = features
  .flatMap((feature) => feature.nav ?? [])
  .sort((a, b) => a.order - b.order)
