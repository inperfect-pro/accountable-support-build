export interface Week {
  start: string
  created: number
  solved: number
  rating_average: number | null
  rating_count: number
}

export interface PriorityFigures {
  priority: string
  reply_target_hours: number
  solve_target_hours: number
  median_reply_hours: number | null
  median_solve_hours: number | null
  reply_breaches: number
  solve_breaches: number
}

export interface Dashboard {
  weeks: Week[]
  priorities: PriorityFigures[]
  open_tickets: number
  open_breached: number
  median_reply_hours: number | null
  rating_average: number | null
  rating_count: number
}

export function formatHours(value: number | null): string {
  if (value === null) return 'None yet'
  if (value < 1) return `${Math.round(value * 60)} min`
  if (value < 48) return `${Number(value.toFixed(1))} h`
  return `${Number((value / 24).toFixed(1))} days`
}

const weekDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

export function formatWeek(start: string): string {
  return weekDay.format(new Date(`${start}T00:00:00Z`))
}
