import { ArrowLeft, Mail, MessageCircle, Phone, RefreshCw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { whatsappLink } from '../../lib/whatsapp'
import { ENQUIRY_STATUSES, useAdminServices, useEnquiry, useRescore, useUpdateEnquiry, useUsers, type EnquiryStatus, type Me } from '../api'
import { budgetLabel, fmtDateTime, STATUS_LABEL, timelineLabel } from '../labels'
import { Btn, ErrorBox, Field, Loading, PageTitle, Panel, PriorityTag, Select, StatusBadge, Textarea, useToast } from '../ui'

export default function EnquiryDetailPage() {
  const me = useOutletContext<Me>()
  const id = Number(useParams().id)
  const { data: e, isLoading, isError, error, refetch } = useEnquiry(id)
  const update = useUpdateEnquiry(id)
  const rescore = useRescore(id)
  const users = useUsers(me.role !== 'editor')
  const services = useAdminServices()
  const serviceName = (slug: string) => services.data?.find((s) => s.slug === slug)?.name ?? slug.replace(/-/g, ' ')
  const toast = useToast()
  const [status, setStatus] = useState<EnquiryStatus | ''>('')
  const [note, setNote] = useState('')
  const [notes, setNotes] = useState<string | null>(null)
  const canEdit = me.role !== 'editor'

  if (isLoading) return <Loading />
  if (isError || !e) return <ErrorBox error={error} onRetry={() => refetch()} />

  const wa = whatsappLink(e.phone, `Hello ${e.fullName.split(' ')[0]}, this is FORMA Interior Studio regarding your enquiry ${e.reference}.`)
  const insights = (e.insights ?? {}) as { summary?: string; reasons?: string[]; recommended_styles?: string[]; suggested_services?: string[]; next_action?: string; budget?: { fit?: string; note?: string } }

  const saveStatus = () => {
    if (!status) return
    update.mutate(
      { status, note: note || undefined },
      {
        onSuccess: () => {
          toast(`Status updated to “${STATUS_LABEL[status]}”.`)
          setStatus('')
          setNote('')
        },
        onError: (err) => toast((err as Error).message, 'error'),
      },
    )
  }

  return (
    <>
      <Link to="/admin/enquiries" className="mb-6 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-ink-muted hover:text-charcoal">
        <ArrowLeft className="size-3.5" /> All enquiries
      </Link>
      <PageTitle
        title={e.fullName}
        subtitle={
          <span className="flex flex-wrap items-center gap-3">
            <span>{e.reference}</span>
            <span>· Received {fmtDateTime(e.createdAt)}</span>
            <StatusBadge status={e.status} />
          </span>
        }
        actions={
          <>
            <a className="inline-flex items-center gap-2 border border-charcoal/80 px-4 py-2.5 text-[0.7rem] uppercase tracking-[0.14em] hover:bg-charcoal hover:text-ivory" href={`mailto:${e.email}?subject=${encodeURIComponent(`Your FORMA enquiry ${e.reference}`)}`}>
              <Mail className="size-3.5" /> Email
            </a>
            <a className="inline-flex items-center gap-2 border border-charcoal/80 px-4 py-2.5 text-[0.7rem] uppercase tracking-[0.14em] hover:bg-charcoal hover:text-ivory" href={`tel:${e.phone.replace(/[^\d+]/g, '')}`}>
              <Phone className="size-3.5" /> Call
            </a>
            {wa && (
              <a className="inline-flex items-center gap-2 bg-olive px-4 py-2.5 text-[0.7rem] uppercase tracking-[0.14em] text-ivory hover:bg-charcoal" href={wa} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="size-3.5" /> WhatsApp
              </a>
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <Panel title="Customer">
            <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
              <Item k="Name" v={e.fullName} />
              <Item k="Email" v={<a href={`mailto:${e.email}`} className="underline-offset-4 hover:underline">{e.email}</a>} />
              <Item k="Phone" v={e.phone} />
              <Item k="Project location" v={e.projectLocation} />
            </dl>
          </Panel>

          <Panel title="Project brief">
            <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <Item k="Property type" v={e.propertyType} />
              <Item k="Approx. size" v={`${e.propertySizeSqft.toLocaleString('en-IN')} sq ft`} />
              <Item k="Preferred style" v={e.preferredStyle} />
              <Item k="Estimated budget" v={budgetLabel(e.budgetRange)} />
              <Item k="Timeline" v={timelineLabel(e.timeline)} />
              <Item k="Consultation requested" v={e.consultationRequested ? 'Yes' : 'No'} />
              {e.serviceName && <Item k="Service of interest" v={e.serviceName} />}
              {e.referenceProjectTitle && <Item k="Inspired by" v={<Link to={`/admin/projects`} className="underline-offset-4 hover:underline">{e.referenceProjectTitle}</Link>} />}
            </dl>
            <div className="mt-6 border-t border-stone pt-4">
              <p className="type-label text-ink-muted">Description</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{e.description || <span className="text-ink-muted">No description provided.</span>}</p>
            </div>
          </Panel>

          <Panel
            title="Lead intelligence"
            actions={
              canEdit && (
                <Btn variant="ghost" onClick={() => rescore.mutate(undefined, { onSuccess: () => toast('Lead re-scored.'), onError: (err) => toast((err as Error).message, 'error') })} loading={rescore.isPending}>
                  <RefreshCw className="size-3.5" /> Re-score
                </Btn>
              )
            }
          >
            {e.scoredAt ? (
              <div className="grid gap-6 text-sm md:grid-cols-[auto_1fr]">
                <div className="flex flex-col items-start gap-2">
                  <span className="text-6xl font-light leading-none tracking-tight tabular-nums">{e.leadScore}</span>
                  <span className="type-label text-ink-muted">Lead score / 100</span>
                  <PriorityTag priority={e.priority} />
                </div>
                <div className="flex flex-col gap-3">
                  <p>
                    <span className="text-ink-muted">Category:</span> {e.category} · <span className="text-ink-muted">Budget tier:</span> {e.budgetTier}
                  </p>
                  {insights.budget?.fit && (
                    <p>
                      <span className="text-ink-muted">Budget fit:</span>{' '}
                      <strong className={`font-medium ${insights.budget.fit === 'under_scoped' ? 'text-danger' : insights.budget.fit === 'tight' ? 'text-charcoal' : 'text-olive'}`}>
                        {insights.budget.fit.replace('_', ' ')}
                      </strong>
                    </p>
                  )}
                  {insights.summary && <p>{insights.summary}</p>}
                  {insights.reasons?.length ? (
                    <ul className="list-disc pl-5 text-ink-muted">
                      {insights.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  ) : null}
                  {insights.recommended_styles?.length ? <p><span className="text-ink-muted">Style directions:</span> {insights.recommended_styles.join(', ')}</p> : null}
                  {insights.suggested_services?.length ? <p><span className="text-ink-muted">Suggested services:</span> {insights.suggested_services.map(serviceName).join(', ')}</p> : null}
                  {insights.next_action && <p className="border-l-2 border-olive pl-3">{insights.next_action}</p>}
                  <p className="text-xs text-ink-muted">Scored {fmtDateTime(e.scoredAt)}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                Not yet scored. The Python intelligence service scores enquiries automatically when it is running; this enquiry is queued and will be scored as soon as it is available.
              </p>
            )}
          </Panel>

          <Panel title="Email notifications">
            {e.emails.length === 0 ? (
              <p className="text-sm text-ink-muted">No emails recorded.</p>
            ) : (
              <ul className="divide-y divide-stone text-sm">
                {e.emails.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                    <span>
                      {m.kind === 'studio_notification' ? 'Studio notification' : 'Client acknowledgement'} → {m.recipient}
                      {m.detail && m.status !== 'sent' && <span className="block text-xs text-ink-muted">{m.detail}</span>}
                    </span>
                    <span className={`text-xs uppercase tracking-[0.1em] ${m.status === 'sent' ? 'text-olive' : m.status === 'failed' ? 'text-danger' : 'text-ink-muted'}`}>{m.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Status">
            <div className="flex flex-col gap-4">
              <p className="text-sm">
                Current: <StatusBadge status={e.status} />
              </p>
              {canEdit ? (
                <>
                  <Field label="Change status to" htmlFor="status">
                    <Select id="status" value={status} onChange={(ev) => setStatus(ev.target.value as EnquiryStatus)}>
                      <option value="">Choose…</option>
                      {ENQUIRY_STATUSES.filter((s) => s !== e.status).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Note (optional)" htmlFor="status-note" hint="Saved in the status history.">
                    <Textarea id="status-note" value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={1000} className="min-h-20" placeholder="e.g. Site visit booked for Friday 11am" />
                  </Field>
                  <Btn onClick={saveStatus} disabled={!status} loading={update.isPending && Boolean(status)}>
                    Update status
                  </Btn>
                </>
              ) : (
                <p className="text-xs text-ink-muted">Editors can view enquiries. Ask an administrator to change status.</p>
              )}
            </div>
          </Panel>

          {canEdit && (
            <Panel title="Assignment & internal notes">
              <div className="flex flex-col gap-4">
                <Field label="Assigned to" htmlFor="assignee">
                  <Select
                    id="assignee"
                    value={e.assignedTo ?? ''}
                    onChange={(ev) =>
                      update.mutate(
                        { assignedTo: ev.target.value ? Number(ev.target.value) : null },
                        { onSuccess: () => toast('Assignment saved.'), onError: (err) => toast((err as Error).message, 'error') },
                      )
                    }
                  >
                    <option value="">Unassigned</option>
                    {users.data?.filter((u) => u.isActive).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Internal notes" htmlFor="internal-notes" hint="Visible to studio staff only.">
                  <Textarea id="internal-notes" value={notes ?? e.internalNotes ?? ''} onChange={(ev) => setNotes(ev.target.value)} maxLength={5000} />
                </Field>
                <Btn
                  variant="secondary"
                  disabled={notes === null || notes === (e.internalNotes ?? '')}
                  loading={update.isPending && notes !== null}
                  onClick={() =>
                    update.mutate(
                      { internalNotes: notes || null },
                      {
                        onSuccess: () => {
                          toast('Notes saved.')
                          setNotes(null)
                        },
                        onError: (err) => toast((err as Error).message, 'error'),
                      },
                    )
                  }
                >
                  Save notes
                </Btn>
              </div>
            </Panel>
          )}

          <Panel title="History">
            <ol className="relative flex flex-col gap-5 border-l border-stone pl-5">
              {e.history.map((h) => (
                <li key={h.id} className="relative text-sm">
                  <span aria-hidden className="absolute -left-[1.6rem] top-1 size-2.5 rounded-full border border-charcoal bg-ivory" />
                  <p>
                    {h.fromStatus ? (
                      <>
                        {STATUS_LABEL[h.fromStatus as EnquiryStatus] ?? h.fromStatus} → <strong className="font-medium">{STATUS_LABEL[h.toStatus as EnquiryStatus] ?? h.toStatus}</strong>
                      </>
                    ) : (
                      <strong className="font-medium">Enquiry received</strong>
                    )}
                  </p>
                  {h.note && <p className="mt-1 text-ink-muted">“{h.note}”</p>}
                  <p className="mt-1 text-xs text-ink-muted">
                    {fmtDateTime(h.createdAt)}
                    {h.changedBy && ` · ${h.changedBy}`}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  )
}

function Item({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div>
      <dt className="type-label text-ink-muted">{k}</dt>
      <dd className="mt-1">{v}</dd>
    </div>
  )
}
