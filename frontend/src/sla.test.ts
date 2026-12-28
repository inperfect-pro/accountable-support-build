import { describe, expect, it } from 'vitest'
import { breached, formatDuration, targets } from './sla'

const at = (time: string) => Date.parse(`2030-03-04T${time}:00Z`)

/** A High ticket raised at 09:00: reply by 13:00, solve by 09:00 the next day. */
const ticket = {
  created_at: '2030-03-04T09:00:00Z',
  first_reply_due_at: '2030-03-04T13:00:00Z',
  solve_due_at: '2030-03-05T09:00:00Z',
  first_replied_at: null as string | null,
  solved_at: null as string | null,
}

const reply = (changes: Partial<typeof ticket>, now: string) =>
  targets({ ...ticket, ...changes }, at(now))[0]

describe('a target still running', () => {
  it('shows the time left', () => {
    expect(reply({}, '10:00')).toMatchObject({ state: 'running', text: '3h left' })
  })

  it('is close once four fifths of the time has gone', () => {
    expect(reply({}, '12:11').state).toBe('running')
    expect(reply({}, '12:12')).toMatchObject({ state: 'close', text: '48m left' })
  })

  it('is breached once its time has passed', () => {
    expect(reply({}, '13:00').state).toBe('close')
    expect(reply({}, '14:30')).toMatchObject({ state: 'breached', text: 'Breached by 1h 30m' })
  })
})

describe('a finished target', () => {
  it('is met when done in time, however long ago', () => {
    const done = { first_replied_at: '2030-03-04T13:00:00Z' }
    expect(reply(done, '23:00')).toMatchObject({ state: 'met', text: 'Met' })
  })

  it('stays breached when done late', () => {
    const done = { first_replied_at: '2030-03-04T13:01:00Z' }
    expect(reply(done, '23:00')).toMatchObject({ state: 'breached', text: 'Breached' })
  })

  it('stops the reply clock when a ticket is solved without a reply', () => {
    const done = { solved_at: '2030-03-04T10:00:00Z' }
    expect(reply(done, '23:00').state).toBe('met')
  })
})

describe('a ticket', () => {
  it('is breached when either target is', () => {
    expect(breached(ticket, at('12:00'))).toBe(false)
    expect(breached(ticket, at('14:00'))).toBe(true)
    const lateSolve = {
      ...ticket,
      first_replied_at: '2030-03-04T10:00:00Z',
      solved_at: '2030-03-05T10:00:00Z',
    }
    expect(breached(lateSolve, at('23:00'))).toBe(true)
  })
})

describe('a duration', () => {
  it('reads in its two largest units', () => {
    const minute = 60_000
    expect(formatDuration(30_000)).toBe('under 1m')
    expect(formatDuration(45 * minute)).toBe('45m')
    expect(formatDuration(125 * minute)).toBe('2h 5m')
    expect(formatDuration((2 * 24 * 60 + 3 * 60 + 9) * minute)).toBe('2d 3h')
  })
})
