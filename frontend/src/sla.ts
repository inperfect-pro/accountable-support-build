/** How a ticket stands against its SLA targets. The API says when each is due. */
import { useEffect, useState } from 'react'
import type { Ticket } from './types'

type Timed = Pick<
  Ticket,
  'created_at' | 'first_reply_due_at' | 'solve_due_at' | 'first_replied_at' | 'solved_at'
>

export interface Target {
  label: 'Reply' | 'Solve'
  due: number
  /** When it was done, or null while the clock is running. */
  done: number | null
  state: 'running' | 'close' | 'breached' | 'met'
  text: string
}

/** A target is close when this share of its time, or less, is left. */
const CLOSE_SHARE = 0.2

export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'under 1m'
  const units = [
    [Math.floor(minutes / 1440), 'd'],
    [Math.floor(minutes / 60) % 24, 'h'],
    [minutes % 60, 'm'],
  ] as const
  const first = units.findIndex(([count]) => count > 0)
  return units
    .slice(first, first + 2)
    .filter(([count]) => count > 0)
    .map(([count, unit]) => `${count}${unit}`)
    .join(' ')
}

function target(
  label: Target['label'],
  created: number,
  due: number,
  done: number | null,
  now: number,
): Target {
  const left = due - (done ?? now)
  const shared = { label, due, done }
  if (left < 0) {
    const text = done === null ? `Breached by ${formatDuration(-left)}` : 'Breached'
    return { ...shared, state: 'breached', text }
  }
  if (done !== null) return { ...shared, state: 'met', text: 'Met' }
  const state = left <= (due - created) * CLOSE_SHARE ? 'close' : 'running'
  return { ...shared, state, text: `${formatDuration(left)} left` }
}

const time = (iso: string | null) => (iso === null ? null : Date.parse(iso))

/** The first reply target, then the solving target. */
export function targets(ticket: Timed, now: number): [Target, Target] {
  const created = Date.parse(ticket.created_at)
  const solved = time(ticket.solved_at)
  // A ticket solved without a reply has nothing left to answer.
  const replied = time(ticket.first_replied_at) ?? solved
  return [
    target('Reply', created, Date.parse(ticket.first_reply_due_at), replied, now),
    target('Solve', created, Date.parse(ticket.solve_due_at), solved, now),
  ]
}

export function breached(ticket: Timed, now: number): boolean {
  return targets(ticket, now).some((t) => t.state === 'breached')
}

/** The time now, updated every half minute so the clocks on screen keep up. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}
