import type { Priority, Status } from '../types'

const slug = (value: string) => value.toLowerCase().replaceAll(' ', '-')

export function StatusPill({ status }: { status: Status }) {
  return <span className={`pill status-${slug(status)}`}>{status}</span>
}

export function PriorityPill({ priority }: { priority: Priority }) {
  return <span className={`pill priority-${slug(priority)}`}>{priority}</span>
}
