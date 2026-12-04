import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAdminProjects, useAdminTestimonials, useTestimonialMutations, type AdminTestimonial, type Me } from '../api'
import { Btn, ConfirmDialog, Empty, ErrorBox, Field, fieldErrors, Input, Loading, PageTitle, Select, Textarea, Toggle, useToast } from '../ui'

type Draft = { id?: number; quote: string; author: string; context: string; projectId: number | null; isSample: boolean; isPublished: boolean; sortOrder: number }

export default function TestimonialsPage() {
  const me = useOutletContext<Me>()
  const { data, isLoading, isError, error, refetch } = useAdminTestimonials()
  const projects = useAdminProjects()
  const m = useTestimonialMutations()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [remove, setRemove] = useState<AdminTestimonial | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    m.save.mutate(draft, {
      onSuccess: () => {
        toast('Testimonial saved.')
        setDraft(null)
        setErrors({})
      },
      onError: (err) => {
        setErrors(fieldErrors(err))
        toast((err as Error).message, 'error')
      },
    })
  }

  return (
    <>
      <PageTitle
        title="Testimonials"
        subtitle="Published testimonials rotate on the home page."
        actions={
          <Btn onClick={() => setDraft({ quote: '', author: '', context: '', projectId: null, isSample: false, isPublished: true, sortOrder: (data?.length ?? 0) + 1 })}>
            <Plus className="size-3.5" /> New testimonial
          </Btn>
        }
      />
      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorBox error={error} onRetry={() => refetch()} />
      ) : !data?.length ? (
        <Empty>No testimonials yet.</Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.map((t) => (
            <li key={t.id} className={`flex flex-col gap-3 border border-stone bg-white p-5 ${t.isPublished ? '' : 'opacity-60'}`}>
              <blockquote className="font-display text-xl italic leading-snug">“{t.quote}”</blockquote>
              <p className="text-sm">
                {t.author} <span className="text-ink-muted">· {t.context}</span>
              </p>
              <p className="text-xs uppercase tracking-[0.1em] text-ink-muted">
                {t.isPublished ? 'Published' : 'Hidden'}
                {t.isSample && ' · Sample'}
              </p>
              <div className="mt-auto flex gap-1">
                <Btn variant="ghost" className="!p-2" aria-label="Edit testimonial" onClick={() => setDraft({ id: t.id, quote: t.quote, author: t.author, context: t.context, projectId: t.projectId, isSample: t.isSample, isPublished: t.isPublished, sortOrder: t.sortOrder })}>
                  <Pencil className="size-4" />
                </Btn>
                {me.role !== 'editor' && (
                  <Btn variant="ghost" className="ml-auto !p-2 text-danger" aria-label="Delete testimonial" onClick={() => setRemove(t)}>
                    <Trash2 className="size-4" />
                  </Btn>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-charcoal/40" onClick={() => setDraft(null)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-lg flex-col gap-5 overflow-y-auto bg-ivory p-6" role="dialog" aria-modal="true" aria-label="Testimonial" noValidate>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl">{draft.id ? 'Edit testimonial' : 'New testimonial'}</h2>
              <button type="button" aria-label="Close" onClick={() => setDraft(null)}><X className="size-5" /></button>
            </div>
            <Field label="Quote *" error={errors.quote} htmlFor="t-quote"><Textarea id="t-quote" maxLength={600} value={draft.quote} onChange={(e) => setDraft({ ...draft, quote: e.target.value })} /></Field>
            <Field label="Client name *" error={errors.author} htmlFor="t-author"><Input id="t-author" value={draft.author} onChange={(e) => setDraft({ ...draft, author: e.target.value })} /></Field>
            <Field label="Context" hint="e.g. Residence · Bengaluru" htmlFor="t-ctx"><Input id="t-ctx" value={draft.context} onChange={(e) => setDraft({ ...draft, context: e.target.value })} /></Field>
            <Field label="Related project" htmlFor="t-proj">
              <Select id="t-proj" value={draft.projectId ?? ''} onChange={(e) => setDraft({ ...draft, projectId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">None</option>
                {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Select>
            </Field>
            <Field label="Sort order" htmlFor="t-sort"><Input id="t-sort" type="number" min={0} value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })} /></Field>
            <Toggle checked={draft.isPublished} onChange={(v) => setDraft({ ...draft, isPublished: v })} label="Published on the website" />
            <Toggle checked={draft.isSample} onChange={(v) => setDraft({ ...draft, isSample: v })} label="Sample testimonial" hint="Labelled as a sample on the website." />
            <div className="mt-auto flex gap-2 pt-4">
              <Btn type="submit" loading={m.save.isPending}>Save</Btn>
              <Btn type="button" variant="ghost" onClick={() => setDraft(null)}>Cancel</Btn>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(remove)}
        title="Delete this testimonial?"
        loading={m.remove.isPending}
        onClose={() => setRemove(null)}
        onConfirm={() => remove && m.remove.mutate(remove.id, { onSuccess: () => { toast('Testimonial deleted.'); setRemove(null) }, onError: (err) => toast((err as Error).message, 'error') })}
      />
    </>
  )
}
