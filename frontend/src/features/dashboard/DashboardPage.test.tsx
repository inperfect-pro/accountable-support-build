import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../App'
import { formatHours, type Dashboard } from './figures'

const figures: Dashboard = {
  weeks: [
    { start: '2026-06-08', created: 12, solved: 9, rating_average: 4.25, rating_count: 8 },
    { start: '2026-06-15', created: 7, solved: 3, rating_average: null, rating_count: 0 },
  ],
  priorities: [
    {
      priority: 'Urgent',
      reply_target_hours: 1,
      solve_target_hours: 4,
      median_reply_hours: 0.5,
      median_solve_hours: null,
      reply_breaches: 2,
      solve_breaches: 5,
    },
  ],
  open_tickets: 10,
  open_breached: 4,
  median_reply_hours: 2.5,
  rating_average: 4.25,
  rating_count: 8,
}

function open(response: Response) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('fetch', async () => response)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** The cells of each row of the table behind a chart. */
function table(title: string) {
  const panel = screen.getByRole('region', { name: title })
  return within(panel)
    .getAllByRole('row', { hidden: true })
    .slice(1)
    .map((row) => within(row).getAllByRole('cell', { hidden: true }).map((c) => c.textContent))
}

describe('the dashboard', () => {
  it('shows the headline figures and what each chart plots', async () => {
    open(Response.json(figures))

    expect(await screen.findByText('4.3 / 5')).toBeInTheDocument()
    expect(screen.getByText('2.5 h')).toBeInTheDocument()
    expect(table('Tickets by week')).toEqual([
      ['8 Jun', '12', '9'],
      ['15 Jun', '7', '3'],
    ])
    expect(table('Time to first reply')).toEqual([['Urgent', '30 min', '1 h']])
    expect(table('Time to solve')).toEqual([['Urgent', 'None yet', '4 h']])
    expect(table('SLA breaches')).toEqual([['Urgent', '2', '5']])
    expect(table('Satisfaction over time')[1]).toEqual(['15 Jun', 'No ratings', '0'])
  })

  it('says when it cannot load', async () => {
    open(new Response(null, { status: 500 }))

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded')
  })
})

describe('formatHours', () => {
  it('picks a unit to suit the length', () => {
    expect([null, 0.25, 4, 72].map(formatHours)).toEqual(['None yet', '15 min', '4 h', '3 days'])
  })
})
