import type { ReactElement, ReactNode } from 'react'
import { ResponsiveContainer } from 'recharts'

export interface Series {
  label: string
  color: string
}

interface Props {
  title: string
  note: string
  series?: Series[]
  /** The same figures as a table: the header row, then one row for each point. */
  table: { head: string[]; rows: ReactNode[][] }
  wide?: boolean
  children: ReactElement
}

export function ChartPanel({ title, note, series, table, wide, children }: Props) {
  return (
    <section className={wide ? 'panel chart wide' : 'panel chart'} aria-label={title}>
      <h2>{title}</h2>
      <p className="chart-note">{note}</p>
      {series && (
        <ul className="legend">
          {series.map((s) => (
            <li key={s.label}>
              <span style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <ResponsiveContainer width="100%" height={wide ? 280 : 240}>
        {children}
      </ResponsiveContainer>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              {table.head.map((cell) => (
                <th key={cell}>{cell}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}
