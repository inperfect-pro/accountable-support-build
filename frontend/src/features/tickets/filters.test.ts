import { describe, expect, it } from 'vitest'
import type { Ticket } from '../../types'
import { readListState, selectTickets } from './filters'
import { tickets } from './testData'

const numbers = (found: Ticket[]) => found.map((t) => t.number)
const select = (query: string) =>
  numbers(selectTickets(tickets, readListState(new URLSearchParams(query))))

describe('selectTickets', () => {
  it('shows the newest first by default', () => {
    expect(select('')).toEqual([1003, 1002, 1001])
  })

  it('searches subjects, organizations and contacts, ignoring case', () => {
    expect(select('q=PRINTER')).toEqual([1001])
    expect(select('q=lantern')).toEqual([1002])
    expect(select('q=priya')).toEqual([1003])
  })

  it('filters by status, priority, customer and assignee', () => {
    expect(select('status=Solved')).toEqual([1001])
    expect(select('priority=Urgent')).toEqual([1002])
    expect(select('organization=3')).toEqual([1003])
    expect(select('assignee=2')).toEqual([1002])
    expect(select('assignee=none')).toEqual([1003])
    expect(select('assignee=2&status=Solved')).toEqual([])
  })

  it('sorts priority by urgency rather than by name', () => {
    expect(select('sort=priority&direction=asc')).toEqual([1001, 1003, 1002])
    expect(select('sort=priority&direction=desc')).toEqual([1002, 1003, 1001])
  })

  it('sorts by text columns', () => {
    expect(select('sort=subject&direction=asc')).toEqual([1002, 1001, 1003])
  })
})
