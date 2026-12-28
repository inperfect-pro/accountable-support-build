import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../../api'
import { ChartPanel } from './ChartPanel'
import './dashboard.css'
import { formatHours, formatWeek, type Dashboard } from './figures'

// Brand colors, checked together for color blindness.
const CERULEAN = '#118ab2'
const CORAL = '#f78c6b'
const RASPBERRY = '#ef476f'
const SEA_MIST = '#cdd8db'

const axis = { tickLine: false, axisLine: false, tick: { fill: '#4f6d78', fontSize: 12 } }
const grid = <CartesianGrid vertical={false} stroke="#e3ebed" />
const dot = { r: 4, strokeWidth: 2, stroke: '#fff' }

export function DashboardPage() {
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/dashboard'),
  })

  if (query.isError) {
    return <p role="alert">The dashboard could not be loaded. Check that Support is still running.</p>
  }
  if (!query.data) return <p>Loading dashboard…</p>
  const data = query.data

  const weeks = data.weeks.map((w) => ({ ...w, label: formatWeek(w.start) }))
  const breaches = data.priorities.reduce((n, p) => n + p.reply_breaches + p.solve_breaches, 0)

  return (
    <>
      <header className="page-header">
        <h1>Dashboard</h1>
      </header>

      <dl className="tiles">
        <Tile tone="sea-green" label="Open tickets" value={String(data.open_tickets)}>
          Not yet solved
        </Tile>
        <Tile tone="raspberry" label="Open and past a target" value={String(data.open_breached)}>
          Reply or solve time has run out
        </Tile>
        <Tile
          tone="marigold"
          label="Median first reply"
          value={formatHours(data.median_reply_hours)}
        >
          All answered tickets
        </Tile>
        <Tile
          tone="coral"
          label="Satisfaction"
          value={data.rating_average === null ? 'None yet' : `${data.rating_average.toFixed(1)} / 5`}
        >
          From {data.rating_count} ratings
        </Tile>
      </dl>

      <div className="charts">
        <ChartPanel
          wide
          title="Tickets by week"
          note="Weeks start on Monday. The last one is this week so far."
          series={[
            { label: 'Created', color: CERULEAN },
            { label: 'Solved', color: CORAL },
          ]}
          table={{
            head: ['Week of', 'Created', 'Solved'],
            rows: weeks.map((w) => [w.label, w.created, w.solved]),
          }}
        >
          <ComposedChart data={weeks} margin={{ top: 8, right: 16, left: -16 }}>
            {grid}
            <XAxis dataKey="label" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip />
            <Area
              name="Created"
              dataKey="created"
              stroke={CERULEAN}
              strokeWidth={2.5}
              fill={CERULEAN}
              fillOpacity={0.12}
              dot={{ ...dot, fill: CERULEAN, fillOpacity: 1 }}
            />
            <Line
              name="Solved"
              dataKey="solved"
              stroke={CORAL}
              strokeWidth={2.5}
              dot={{ ...dot, fill: CORAL }}
            />
          </ComposedChart>
        </ChartPanel>

        <MedianChart
          title="Time to first reply"
          column="reply"
          priorities={data.priorities}
        />
        <MedianChart title="Time to solve" column="solve" priorities={data.priorities} />

        <ChartPanel
          title="SLA breaches"
          note={`${breaches} missed targets across all tickets, open and solved.`}
          series={[
            { label: 'First reply', color: CERULEAN },
            { label: 'Solve', color: RASPBERRY },
          ]}
          table={{
            head: ['Priority', 'First reply', 'Solve'],
            rows: data.priorities.map((p) => [p.priority, p.reply_breaches, p.solve_breaches]),
          }}
        >
          <BarChart data={data.priorities} margin={{ top: 20, left: -24 }} barGap={2}>
            {grid}
            <XAxis dataKey="priority" {...axis} />
            <YAxis allowDecimals={false} {...axis} />
            <Tooltip cursor={{ fill: '#f0f4f5' }} />
            <Bar name="First reply" dataKey="reply_breaches" fill={CERULEAN} radius={[4, 4, 0, 0]}>
              <LabelList position="top" fill="#073b4c" fontSize={12} />
            </Bar>
            <Bar name="Solve" dataKey="solve_breaches" fill={RASPBERRY} radius={[4, 4, 0, 0]}>
              <LabelList position="top" fill="#073b4c" fontSize={12} />
            </Bar>
          </BarChart>
        </ChartPanel>

        <ChartPanel
          title="Satisfaction over time"
          note="Average rating from 1 to 5, by the week the customer gave it."
          table={{
            head: ['Week of', 'Average', 'Ratings'],
            rows: weeks.map((w) => [
              w.label,
              w.rating_average?.toFixed(1) ?? 'No ratings',
              w.rating_count,
            ]),
          }}
        >
          <LineChart data={weeks} margin={{ top: 8, right: 16, left: -24 }}>
            {grid}
            <XAxis dataKey="label" {...axis} />
            <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} />
            <Tooltip />
            <Line
              name="Average rating"
              dataKey="rating_average"
              stroke={CERULEAN}
              strokeWidth={2.5}
              dot={{ ...dot, fill: CERULEAN }}
              connectNulls
            />
          </LineChart>
        </ChartPanel>
      </div>
    </>
  )
}

function MedianChart({
  title,
  column,
  priorities,
}: {
  title: string
  column: 'reply' | 'solve'
  priorities: Dashboard['priorities']
}) {
  const rows = priorities.map((p) => ({
    priority: p.priority,
    median: p[`median_${column}_hours`],
    target: p[`${column}_target_hours`],
  }))
  return (
    <ChartPanel
      title={title}
      note="Median by priority, next to the target."
      series={[
        { label: 'Median', color: CERULEAN },
        { label: 'Target', color: SEA_MIST },
      ]}
      table={{
        head: ['Priority', 'Median', 'Target'],
        rows: rows.map((r) => [r.priority, formatHours(r.median), formatHours(r.target)]),
      }}
    >
      <BarChart data={rows} margin={{ top: 20, left: -8 }} barGap={2}>
        {grid}
        <XAxis dataKey="priority" {...axis} />
        <YAxis unit=" h" {...axis} />
        <Tooltip
          cursor={{ fill: '#f0f4f5' }}
          formatter={(value) => formatHours(Number(value))}
        />
        <Bar name="Median" dataKey="median" fill={CERULEAN} radius={[4, 4, 0, 0]}>
          <LabelList
            position="top"
            fill="#073b4c"
            fontSize={12}
            // A non-breaking space keeps the label on one line over a narrow bar.
              formatter={(value) =>
                value == null ? '' : formatHours(Number(value)).replace(' ', '\u00a0')
              }
          />
        </Bar>
        <Bar name="Target" dataKey="target" fill={SEA_MIST} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartPanel>
  )
}

function Tile({
  tone,
  label,
  value,
  children,
}: {
  tone: string
  label: string
  value: string
  children: ReactNode
}) {
  return (
    <div className={`tile tile-${tone}`}>
      <dt>{label}</dt>
      <dd className="tile-value">{value}</dd>
      <dd>{children}</dd>
    </div>
  )
}
