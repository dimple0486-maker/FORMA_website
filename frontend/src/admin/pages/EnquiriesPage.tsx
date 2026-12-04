import { Download, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { BUDGET_RANGES } from '../../lib/types'
import { ENQUIRY_STATUSES, useEnquiries, type Me } from '../api'
import { budgetLabel, fmtDate, STATUS_LABEL } from '../labels'
import { Btn, Empty, ErrorBox, Input, Loading, PageTitle, PriorityTag, Select, StatusBadge } from '../ui'

export default function EnquiriesPage() {
  const me = useOutletContext<Me>()
  const [params, setParams] = useSearchParams()
  const filters = {
    status: params.get('status') ?? '',
    priority: params.get('priority') ?? '',
    budget: params.get('budget') ?? '',
    q: params.get('q') ?? '',
    sort: params.get('sort') ?? 'newest',
    page: Number(params.get('page') ?? 1),
  }
  const [search, setSearch] = useState(filters.q)
  const { data, isLoading, isError, error, refetch, isFetching } = useEnquiries(filters)

  const update = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === '' || v === undefined) next.delete(k)
      else next.set(k, String(v))
    }
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== filters.q) update({ q: search })
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const canExport = me.role !== 'editor'

  return (
    <>
      <PageTitle
        title="Enquiries"
        subtitle={data ? `${data.meta.total} enquir${data.meta.total === 1 ? 'y' : 'ies'}${isFetching ? ' · updating…' : ''}` : undefined}
        actions={
          canExport && (
            <a href="/api/admin/enquiries.csv" className="inline-flex items-center gap-2 border border-charcoal/80 px-4 py-2.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] hover:bg-charcoal hover:text-ivory">
              <Download className="size-3.5" /> Export CSV
            </a>
          )
        }
      />

      <div className="mb-6 grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <label className="relative">
          <span className="sr-only">Search enquiries</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone, reference, location" className="pl-9" />
        </label>
        <Select aria-label="Filter by status" value={filters.status} onChange={(e) => update({ status: e.target.value })}>
          <option value="">All statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
        <Select aria-label="Filter by priority" value={filters.priority} onChange={(e) => update({ priority: e.target.value })}>
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </Select>
        <Select aria-label="Filter by budget" value={filters.budget} onChange={(e) => update({ budget: e.target.value })}>
          <option value="">All budgets</option>
          {BUDGET_RANGES.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="score">Highest lead score</option>
        </Select>
      </div>

      {isLoading ? (
        <Loading />
      ) : isError || !data ? (
        <ErrorBox error={error} onRetry={() => refetch()} />
      ) : data.data.length === 0 ? (
        <Empty>No enquiries match these filters.</Empty>
      ) : (
        <>
          <div className="overflow-x-auto border border-stone bg-white">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-stone bg-ivory">
                <tr className="type-label text-ink-muted">
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Budget</th>
                  <th className="px-4 py-3 font-medium">Priority</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone">
                {data.data.map((e) => (
                  <tr key={e.id} className="relative hover:bg-ivory">
                    <td className="px-4 py-3">
                      <Link to={`/admin/enquiries/${e.id}`} className="font-medium after:absolute after:inset-0 hover:underline">
                        {e.fullName}
                      </Link>
                      <span className="block text-xs text-ink-muted">
                        {e.reference} · {e.email}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {e.propertyType} · {e.propertySizeSqft.toLocaleString('en-IN')} sq ft
                      <span className="block text-xs text-ink-muted">
                        {e.projectLocation}
                        {e.serviceName && ` · ${e.serviceName}`}
                        {e.consultationRequested && ' · wants consultation'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{budgetLabel(e.budgetRange)}</td>
                    <td className="px-4 py-3">
                      <PriorityTag priority={e.priority} score={e.leadScore} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={e.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-muted">{fmtDate(e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.meta.pages > 1 && (
            <nav aria-label="Pagination" className="mt-5 flex items-center justify-between text-sm">
              <span className="text-ink-muted">
                Page {data.meta.page} of {data.meta.pages}
              </span>
              <div className="flex gap-2">
                <Btn variant="secondary" disabled={data.meta.page <= 1} onClick={() => update({ page: data.meta.page - 1 })}>
                  Previous
                </Btn>
                <Btn variant="secondary" disabled={data.meta.page >= data.meta.pages} onClick={() => update({ page: data.meta.page + 1 })}>
                  Next
                </Btn>
              </div>
            </nav>
          )}
        </>
      )}
    </>
  )
}
