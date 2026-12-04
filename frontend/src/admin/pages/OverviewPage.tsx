import { ArrowRight } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { ENQUIRY_STATUSES, useOverview, type Me } from '../api'
import { budgetLabel, STATUS_LABEL, timeAgo } from '../labels'
import { ErrorBox, Loading, PageTitle, Panel, PriorityTag, Stat, StatusBadge } from '../ui'

export default function OverviewPage() {
  const me = useOutletContext<Me>()
  const { data, isLoading, isError, error, refetch } = useOverview()

  if (isLoading) return <Loading />
  if (isError || !data) return <ErrorBox error={error} onRetry={() => refetch()} />
  const e = data.enquiries
  const maxStatus = Math.max(1, ...Object.values(e.byStatus).map((n) => n ?? 0))

  return (
    <>
      <PageTitle title={`Good ${greeting()}, ${me.name.split(' ')[0]}.`} subtitle="Live figures from the studio database." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total enquiries" value={e.total} hint={`${e.newThisWeek} in the last 7 days`} tone="dark" />
        <Stat label="Pending enquiries" value={e.pending} hint="New, contacted or consultation scheduled" />
        <Stat label="Completed projects" value={e.completed} hint="Enquiries marked completed" tone="olive" />
        <Stat label="High-priority leads" value={e.highPriority} hint={`${e.consultationsRequested} new consultation request(s)`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel
          title="Recent enquiries"
          className="xl:col-span-2"
          actions={
            <Link to="/admin/enquiries" className="inline-flex items-center gap-1 text-xs underline-offset-4 hover:underline">
              All enquiries <ArrowRight className="size-3" />
            </Link>
          }
        >
          {data.recentEnquiries.length === 0 ? (
            <p className="py-6 text-sm text-ink-muted">No enquiries yet. New submissions from the website will appear here.</p>
          ) : (
            <ul className="-my-2 divide-y divide-stone">
              {data.recentEnquiries.map((r) => (
                <li key={r.id}>
                  <Link to={`/admin/enquiries/${r.id}`} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3 hover:bg-ivory md:grid-cols-[1.4fr_1fr_auto_auto] md:items-center">
                    <span>
                      <span className="block font-medium">{r.fullName}</span>
                      <span className="text-xs text-ink-muted">
                        {r.reference} · {r.propertyType}, {r.projectLocation}
                      </span>
                    </span>
                    <span className="hidden text-sm md:block">{budgetLabel(r.budgetRange)}</span>
                    <span className="hidden md:block">
                      <PriorityTag priority={r.priority} score={r.leadScore} />
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <StatusBadge status={r.status} />
                      <span className="text-[0.7rem] text-ink-muted">{timeAgo(r.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel title="Enquiry pipeline">
            <ul className="flex flex-col gap-3">
              {ENQUIRY_STATUSES.map((s) => {
                const n = e.byStatus[s] ?? 0
                return (
                  <li key={s}>
                    <Link to={`/admin/enquiries?status=${s}`} className="group block">
                      <span className="flex justify-between text-sm">
                        <span className="group-hover:underline">{STATUS_LABEL[s]}</span>
                        <span className="tabular-nums">{n}</span>
                      </span>
                      <span className="mt-1 block h-1.5 bg-sand">
                        <span className="block h-full bg-charcoal transition-[width]" style={{ width: `${(n / maxStatus) * 100}%` }} />
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Panel>

          <Panel title="Portfolio">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-ink-muted">Published</dt>
                <dd className="text-3xl font-light tabular-nums">{data.projects.published}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Drafts</dt>
                <dd className="text-3xl font-light tabular-nums">{data.projects.drafts}</dd>
              </div>
            </dl>
            <Link to="/admin/projects/new" className="mt-4 inline-flex items-center gap-1 text-xs underline-offset-4 hover:underline">
              Add a project <ArrowRight className="size-3" />
            </Link>
          </Panel>

          <Panel title="Integrations">
            <ul className="flex flex-col gap-2.5 text-sm">
              <Integration label="Email notifications" ok={data.integrations.email === 'configured'} offText="SMTP not configured — emails are logged, not sent" />
              <Integration label="Lead intelligence (Python)" ok={data.integrations.intelligence === 'online'} offText={data.integrations.intelligence === 'offline' ? 'Configured but not responding — enquiries queue for scoring' : 'Not configured'} />
              <Integration label="WhatsApp button" ok={data.integrations.whatsapp === 'configured'} offText="WHATSAPP_NUMBER not set — button hidden" />
            </ul>
          </Panel>
        </div>
      </div>
    </>
  )
}

function Integration({ label, ok, offText }: { label: string; ok: boolean; offText: string }) {
  return (
    <li className="flex items-start gap-2.5">
      <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${ok ? 'bg-olive' : 'bg-taupe'}`} />
      <span>
        {label}
        <span className="block text-xs text-ink-muted">{ok ? 'Configured' : offText}</span>
      </span>
    </li>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'
}
