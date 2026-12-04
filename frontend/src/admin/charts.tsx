/**
 * Minimal, dependency-free charts for the admin analytics page.
 *
 * Follows the studio's data-viz rules: single validated series colour
 * (--viz-series, #66801f: OKLCH chroma ≥ 0.10, ≥ 3:1 on white), 2px lines,
 * ≤ 14px bars with 4px rounded data-ends and square baselines, hairline
 * recessive grid, text in text tokens (never the series colour), hover AND
 * keyboard tooltips, and a data-table view for every chart. One axis only.
 */
import { clsx } from 'clsx'
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'

export const VIZ = {
  series: '#66801f',
  seriesWash: 'rgba(102,128,31,0.10)',
  grid: '#ebe7df',
  axis: '#6b675f',
}

// ── Formatting ──────────────────────────────────────────────────────────────
const nf = new Intl.NumberFormat('en-IN')
export const fmtInt = (n: number) => nf.format(n)
export function fmtCompact(n: number) {
  if (Math.abs(n) >= 1e7) return `${(n / 1e7).toFixed(1).replace(/\.0$/, '')} Cr`
  if (Math.abs(n) >= 1e5) return `${(n / 1e5).toFixed(1).replace(/\.0$/, '')} L`
  if (Math.abs(n) >= 1e4) return `${(n / 1e3).toFixed(0)}K`
  return nf.format(n)
}

// ── Data table (always available) ───────────────────────────────────────────
export function DataTable({ columns, rows }: { columns: string[]; rows: (string | number | null)[][] }) {
  return (
    <details className="mt-4 text-xs">
      <summary className="cursor-pointer select-none text-ink-muted hover:text-charcoal">View as table</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-stone text-ink-muted">
              {columns.map((c) => (
                <th key={c} className="py-1.5 pr-4 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-stone/60">
                {r.map((v, j) => (
                  <td key={j} className="py-1.5 pr-4">
                    {v ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

// ── Horizontal bar list (magnitude, single series) ─────────────────────────
export interface BarRow {
  label: string
  value: number
  /** Secondary detail shown in the tooltip and table. */
  detail?: string
}

export function BarList({ rows, format = fmtInt, emptyText = 'No data in this period yet.', label }: { rows: BarRow[]; format?: (n: number) => string; emptyText?: string; label: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  const [active, setActive] = useState<number | null>(null)
  if (!rows.length || max === 0) return <p className="py-6 text-sm text-ink-muted">{emptyText}</p>

  return (
    <div>
      <ul className="flex flex-col gap-2.5" aria-label={label}>
        {rows.map((r, i) => {
          const pct = (r.value / max) * 100
          return (
            <li
              key={r.label + i}
              tabIndex={0}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              aria-label={`${r.label}: ${format(r.value)}${r.detail ? `, ${r.detail}` : ''}`}
              className="group relative grid grid-cols-[minmax(7rem,38%)_1fr] items-center gap-3 py-0.5 outline-none focus-visible:outline-1 focus-visible:outline-charcoal"
            >
              <span className="truncate text-sm" title={r.label}>
                {r.label}
              </span>
              <span className="flex items-center gap-2">
                {/* 14px bar, square baseline, 4px rounded data-end */}
                <span
                  className="block h-3.5 rounded-r-[4px] transition-opacity"
                  style={{ width: `${Math.max(pct, r.value > 0 ? 1.5 : 0)}%`, background: VIZ.series, opacity: active === null || active === i ? 1 : 0.45 }}
                />
                <span className="shrink-0 text-xs tabular-nums text-ink-muted">{format(r.value)}</span>
              </span>
              {active === i && r.detail && (
                <span role="tooltip" className="pointer-events-none absolute bottom-full right-0 z-10 mb-1 whitespace-nowrap bg-charcoal px-2.5 py-1.5 text-xs text-ivory shadow">
                  <strong className="font-semibold">{format(r.value)}</strong> · {r.label}
                  <span className="block text-ivory/70">{r.detail}</span>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <DataTable columns={['Item', 'Value', 'Detail']} rows={rows.map((r) => [r.label, format(r.value), r.detail ?? null])} />
    </div>
  )
}

// ── Line chart over time (single series, one axis) ──────────────────────────
export interface Point {
  x: string // ISO date
  y: number
}

const W = 640
const H = 200
const PAD = { l: 36, r: 16, t: 12, b: 26 }

function niceMax(v: number) {
  if (v <= 4) return 4
  const pow = 10 ** Math.floor(Math.log10(v))
  const n = v / pow
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * pow
}

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })

export function LineChart({ points, label, unit }: { points: Point[]; label: string; unit: string }) {
  const id = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const [idx, setIdx] = useState<number | null>(null)
  const total = points.reduce((s, p) => s + p.y, 0)

  const geo = useMemo(() => {
    const max = niceMax(Math.max(1, ...points.map((p) => p.y)))
    const iw = W - PAD.l - PAD.r
    const ih = H - PAD.t - PAD.b
    const x = (i: number) => PAD.l + (points.length <= 1 ? iw / 2 : (i / (points.length - 1)) * iw)
    const y = (v: number) => PAD.t + ih - (v / max) * ih
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')
    const area = points.length ? `${path} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z` : ''
    const ticks = [0, max / 2, max]
    const xTickEvery = Math.max(1, Math.ceil(points.length / 6))
    return { max, x, y, path, area, ticks, xTickEvery }
  }, [points])

  if (!points.length || total === 0) return <p className="py-6 text-sm text-ink-muted">No {unit} recorded in this period yet.</p>

  const onMove = (clientX: number) => {
    const svg = svgRef.current
    if (!svg) return
    const r = svg.getBoundingClientRect()
    const px = ((clientX - r.left) / r.width) * W
    let best = 0
    points.forEach((_, i) => {
      if (Math.abs(geo.x(i) - px) < Math.abs(geo.x(best) - px)) best = i
    })
    setIdx(best)
  }
  const last = points.length - 1
  const a = idx ?? null

  return (
    <div>
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none outline-none focus-visible:outline-1 focus-visible:outline-charcoal"
          role="img"
          aria-labelledby={`${id}-t`}
          tabIndex={0}
          onPointerMove={(e) => onMove(e.clientX)}
          onPointerLeave={() => setIdx(null)}
          onFocus={() => setIdx(last)}
          onBlur={() => setIdx(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setIdx((v) => Math.max(0, (v ?? last) - 1))
            if (e.key === 'ArrowRight') setIdx((v) => Math.min(last, (v ?? last) + 1))
          }}
        >
          <title id={`${id}-t`}>{`${label}: ${fmtInt(total)} ${unit} in total. Use arrow keys to read weekly values.`}</title>
          {geo.ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={geo.y(t)} y2={geo.y(t)} stroke={VIZ.grid} strokeWidth={1} />
              <text x={PAD.l - 8} y={geo.y(t) + 4} textAnchor="end" fontSize="11" fill={VIZ.axis} className="tabular-nums">
                {fmtCompact(t)}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            (i % geo.xTickEvery === 0 && last - i >= Math.ceil(geo.xTickEvery / 2)) || i === last ? (
              <text key={p.x} x={geo.x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'} fontSize="11" fill={VIZ.axis}>
                {dateFmt.format(new Date(p.x))}
              </text>
            ) : null,
          )}
          <path d={geo.area} fill={VIZ.seriesWash} />
          <path d={geo.path} fill="none" stroke={VIZ.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {/* End marker + direct label on the latest value */}
          <circle cx={geo.x(last)} cy={geo.y(points[last].y)} r={4} fill={VIZ.series} stroke="#fff" strokeWidth={2} />
          {a !== null && (
            <g>
              <line x1={geo.x(a)} x2={geo.x(a)} y1={PAD.t} y2={H - PAD.b} stroke={VIZ.axis} strokeWidth={1} opacity={0.5} />
              <circle cx={geo.x(a)} cy={geo.y(points[a].y)} r={5} fill={VIZ.series} stroke="#fff" strokeWidth={2} />
            </g>
          )}
        </svg>
        {a !== null && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap bg-charcoal px-2.5 py-1.5 text-xs text-ivory shadow"
            style={{ left: `${(geo.x(a) / W) * 100}%` }}
          >
            <span className="flex items-center gap-2">
              <span aria-hidden className="inline-block h-0.5 w-3" style={{ background: VIZ.series }} />
              <strong className="font-semibold tabular-nums">{fmtInt(points[a].y)}</strong> {unit}
            </span>
            <span className="block text-ivory/70">Week of {dateFmt.format(new Date(points[a].x))}</span>
          </div>
        )}
      </div>
      <DataTable columns={['Week of', unit[0].toUpperCase() + unit.slice(1)]} rows={points.map((p) => [dateFmt.format(new Date(p.x)), p.y])} />
    </div>
  )
}

// ── Stat tile ───────────────────────────────────────────────────────────────
export function StatTile({ label, value, delta, note }: { label: string; value: ReactNode; delta?: { pct: number | null; vs: string } | null; note?: string }) {
  const up = delta?.pct !== null && delta?.pct !== undefined && delta.pct > 0
  const down = delta?.pct !== null && delta?.pct !== undefined && delta.pct < 0
  return (
    <div className="flex flex-col gap-2 border border-stone bg-white p-5">
      <span className="text-xs text-ink-muted">{label}</span>
      <span className="text-4xl font-semibold leading-none tracking-tight">{value}</span>
      {delta && delta.pct !== null && (
        <span className={clsx('text-xs', up ? 'text-olive' : down ? 'text-danger' : 'text-ink-muted')}>
          {up ? '▲' : down ? '▼' : '—'} {Math.abs(delta.pct)}% vs {delta.vs}
        </span>
      )}
      {note && <span className="text-xs text-ink-muted">{note}</span>}
    </div>
  )
}
