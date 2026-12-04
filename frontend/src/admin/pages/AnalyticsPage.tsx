import { clsx } from 'clsx'
import { useState } from 'react'
import { useAnalytics } from '../api'
import { BarList, fmtCompact, fmtInt, LineChart, StatTile } from '../charts'
import { STATUS_LABEL } from '../labels'
import { Loading, PageTitle, Panel } from '../ui'

// ── Report shapes (from backend-python/app/services/analytics.py) ───────────
interface Summary {
  enquiries: number
  enquiries_previous_period: number
  enquiries_change_pct: number | null
  completed: number
  win_rate_pct: number | null
  high_priority: number
  consultations_requested: number
  avg_lead_score: number | null
  unscored: number
  open_pipeline_value_inr: number
  page_views: number
  sessions: number
  project_views: number
  visit_to_enquiry_pct: number | null
}
interface Funnel {
  steps: { key: string; label: string; count: number; from_previous_pct: number | null }[]
}
interface Budgets {
  total: number
  insight: string
  bands: { budget_range: string; label: string; enquiries: number; share_pct: number; completed: number; win_rate_pct: number | null; avg_lead_score: number | null; open_pipeline_value_inr: number }[]
}
interface Trends {
  series: { week: string; enquiries: number; high_priority: number; page_views: number; sessions: number }[]
}
type Group = { key: string; enquiries: number; avg_lead_score: number | null; completed: number }[]
interface Leads {
  by_priority: Group
  by_category: Group
  by_property_type: Group
  by_style: Group
  by_timeline: Group
  top_locations: Group
}
interface Traffic {
  top_pages: { path: string; views: number; sessions: number }[]
  top_projects: { slug: string; title: string; views: number }[]
  devices: { device: string; sessions: number }[]
  referrers: { referrer: string; sessions: number }[]
  interactions: { event_type: string; events: number }[]
}

const RANGES = [
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 180, label: 'Last 6 months' },
  { days: 365, label: 'Last 12 months' },
]

const TIMELINE: Record<string, string> = { immediately: 'Immediately', '1_3_months': '1–3 months', '3_6_months': '3–6 months', '6_plus_months': '6+ months', exploring: 'Exploring' }
const EVENT: Record<string, string> = { cta_click: 'CTA clicks', whatsapp_click: 'WhatsApp clicks', filter_used: 'Portfolio filter used', enquiry_started: 'Enquiry form started' }

const groupRows = (g: Group | undefined, map?: (k: string) => string) =>
  (g ?? []).map((r) => ({
    label: map ? map(r.key) : r.key,
    value: r.enquiries,
    detail: `Avg lead score ${r.avg_lead_score ?? '—'} · ${r.completed} completed`,
  }))

export default function AnalyticsPage() {
  const [days, setDays] = useState(90)
  const summary = useAnalytics<Summary>('summary', days)
  const funnel = useAnalytics<Funnel>('funnel', days)
  const budgets = useAnalytics<Budgets>('budgets', days)
  const trends = useAnalytics<Trends>('trends', days)
  const leads = useAnalytics<Leads>('leads', days)
  const traffic = useAnalytics<Traffic>('traffic', days)
  const all = [summary, funnel, budgets, trends, leads, traffic]
  const fetching = all.some((q) => q.isFetching)

  if (summary.isLoading) return <Loading label="Computing reports…" />
  if (summary.isError) {
    return (
      <>
        <PageTitle title="Analytics" />
        <Panel title="Analytics service unavailable">
          <p className="text-sm text-ink-muted">{(summary.error as Error).message}</p>
          <p className="mt-2 text-sm text-ink-muted">
            Reports are produced by the Python intelligence service. Start it with <code className="bg-sand px-1">npm run dev:intelligence</code> and refresh this page.
          </p>
        </Panel>
      </>
    )
  }
  const s = summary.data!
  const prevLabel = `previous ${days} days`

  return (
    <>
      <PageTitle title="Analytics" subtitle="Computed live from the studio database by the intelligence service." />

      {/* Filters: one row, above everything they scope */}
      <div role="group" aria-label="Date range" className="mb-6 flex flex-wrap gap-1">
        {RANGES.map((r) => (
          <button
            key={r.days}
            type="button"
            aria-pressed={days === r.days}
            onClick={() => setDays(r.days)}
            className={clsx('px-3 py-2 text-xs transition-colors', days === r.days ? 'bg-charcoal text-ivory' : 'border border-stone bg-white hover:border-charcoal')}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className={clsx('transition-opacity', fetching && 'opacity-60')} aria-busy={fetching}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatTile label="Enquiries" value={fmtInt(s.enquiries)} delta={s.enquiries_previous_period ? { pct: s.enquiries_change_pct, vs: prevLabel } : null} note={!s.enquiries_previous_period ? `${s.enquiries_previous_period} in the ${prevLabel}` : undefined} />
          <StatTile label="Win rate" value={s.win_rate_pct === null ? '—' : `${s.win_rate_pct}%`} note={`${s.completed} completed`} />
          <StatTile label="Average lead score" value={s.avg_lead_score ?? '—'} note={`${s.high_priority} high priority${s.unscored ? ` · ${s.unscored} unscored` : ''}`} />
          <StatTile label="Open pipeline" value={`₹${fmtCompact(s.open_pipeline_value_inr)}`} note="Budget midpoints of open enquiries" />
          <StatTile label="Visit → enquiry" value={s.visit_to_enquiry_pct === null ? '—' : `${s.visit_to_enquiry_pct}%`} note={`${fmtInt(s.sessions)} visits · ${fmtInt(s.page_views)} page views`} />
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Panel title="Enquiries per week">
            <LineChart label="Enquiries per week" unit="enquiries" points={(trends.data?.series ?? []).map((w) => ({ x: w.week, y: w.enquiries }))} />
          </Panel>
          <Panel title="Website visits per week">
            <LineChart label="Website visits per week" unit="visits" points={(trends.data?.series ?? []).map((w) => ({ x: w.week, y: w.sessions }))} />
          </Panel>

          <Panel title="Conversion funnel">
            <BarList
              label="Conversion funnel"
              rows={(funnel.data?.steps ?? []).map((st) => ({
                label: st.label,
                value: st.count,
                detail: st.from_previous_pct === null ? 'Start of funnel' : `${st.from_previous_pct}% of previous step`,
              }))}
            />
          </Panel>

          <Panel title="Budget mix">
            {budgets.data && budgets.data.total > 0 && <p className="mb-4 text-sm">{budgets.data.insight}</p>}
            <BarList
              label="Enquiries by budget band"
              rows={(budgets.data?.bands ?? []).map((b) => ({
                label: b.label,
                value: b.enquiries,
                detail: `${b.share_pct}% of enquiries · win rate ${b.win_rate_pct ?? '—'}% · avg score ${b.avg_lead_score ?? '—'} · open ₹${fmtCompact(b.open_pipeline_value_inr)}`,
              }))}
              emptyText="No enquiries in this period yet."
            />
          </Panel>

          <Panel title="Lead priority">
            <BarList label="Enquiries by priority" rows={groupRows(leads.data?.by_priority, (k) => (k === 'unscored' ? 'Unscored' : k[0].toUpperCase() + k.slice(1)))} />
          </Panel>
          <Panel title="Enquiry categories">
            <BarList label="Enquiries by category" rows={groupRows(leads.data?.by_category)} />
          </Panel>
          <Panel title="Property types">
            <BarList label="Enquiries by property type" rows={groupRows(leads.data?.by_property_type)} />
          </Panel>
          <Panel title="Preferred styles">
            <BarList label="Enquiries by preferred style" rows={groupRows(leads.data?.by_style)} />
          </Panel>
          <Panel title="Project timelines">
            <BarList label="Enquiries by timeline" rows={groupRows(leads.data?.by_timeline, (k) => TIMELINE[k] ?? k)} />
          </Panel>
          <Panel title="Top locations">
            <BarList label="Enquiries by city" rows={groupRows(leads.data?.top_locations)} />
          </Panel>

          <Panel title="Most viewed projects">
            <BarList label="Project views" rows={(traffic.data?.top_projects ?? []).map((p) => ({ label: p.title, value: p.views }))} emptyText="No project views recorded yet." />
          </Panel>
          <Panel title="Top pages">
            <BarList label="Page views" rows={(traffic.data?.top_pages ?? []).map((p) => ({ label: p.path, value: p.views, detail: `${p.sessions} visits` }))} emptyText="No page views recorded yet." />
          </Panel>
          <Panel title="Devices">
            <BarList label="Visits by device" rows={(traffic.data?.devices ?? []).map((d) => ({ label: d.device[0].toUpperCase() + d.device.slice(1), value: d.sessions }))} emptyText="No visits recorded yet." />
          </Panel>
          <Panel title="Traffic sources (visits)">
            <BarList label="Visits by source" rows={(traffic.data?.referrers ?? []).map((r) => ({ label: r.referrer.replace(/^www[.]/, ''), value: r.sessions }))} emptyText="No traffic recorded yet." />
          </Panel>
          <Panel title="Key interactions (events)" className="xl:col-span-2">
            <BarList label="Key interactions" rows={(traffic.data?.interactions ?? []).map((i) => ({ label: EVENT[i.event_type] ?? i.event_type, value: i.events }))} emptyText="No interactions recorded yet." />
          </Panel>
        </div>

        <p className="mt-8 text-xs text-ink-muted">
          Status stages in the funnel follow the enquiry workflow ({Object.values(STATUS_LABEL).join(' → ')}). Visits are counted with first-party,
          cookie-less analytics; automated browsers and visitors with Do-Not-Track are excluded.
        </p>
      </div>
    </>
  )
}
