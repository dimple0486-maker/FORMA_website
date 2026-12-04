import { Eye, EyeOff, ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { imageUrl } from '../../lib/image'
import { useAdminServices, useServiceMutations, type AdminService, type Me } from '../api'
import { Btn, ConfirmDialog, Empty, ErrorBox, Field, fieldErrors, Input, Loading, PageTitle, Textarea, Toggle, useToast } from '../ui'

type Draft = { id?: number; name: string; summary: string; description: string; deliverables: string; image: string; isActive: boolean; sortOrder: number }
const blank: Draft = { name: '', summary: '', description: '', deliverables: '', image: '', isActive: true, sortOrder: 0 }

export default function AdminServicesPage() {
  const me = useOutletContext<Me>()
  const { data, isLoading, isError, error, refetch } = useAdminServices()
  const m = useServiceMutations()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [remove, setRemove] = useState<AdminService | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const [uploadFor, setUploadFor] = useState<number | null>(null)

  const edit = (s: AdminService) =>
    setDraft({ id: s.id, name: s.name, summary: s.summary, description: s.description, deliverables: s.deliverables.join('\n'), image: s.image ?? '', isActive: s.isActive, sortOrder: s.sortOrder })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    setErrors({})
    m.save.mutate(
      {
        id: draft.id,
        name: draft.name,
        summary: draft.summary,
        description: draft.description,
        deliverables: draft.deliverables.split('\n').map((d) => d.trim()).filter(Boolean),
        image: draft.image || null,
        isActive: draft.isActive,
        sortOrder: draft.sortOrder,
      },
      {
        onSuccess: () => {
          toast(draft.id ? 'Service saved.' : 'Service created.')
          setDraft(null)
        },
        onError: (err) => {
          setErrors(fieldErrors(err))
          toast((err as Error).message, 'error')
        },
      },
    )
  }

  return (
    <>
      <PageTitle
        title="Services"
        subtitle="Shown on the Services page and the home page. Hidden services are kept but not displayed."
        actions={
          <Btn onClick={() => setDraft({ ...blank, sortOrder: (data?.length ?? 0) + 1 })}>
            <Plus className="size-3.5" /> New service
          </Btn>
        }
      />

      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorBox error={error} onRetry={() => refetch()} />
      ) : !data?.length ? (
        <Empty>No services yet.</Empty>
      ) : (
        <ul className="divide-y divide-stone border border-stone bg-white">
          {data.map((s) => (
            <li key={s.id} className={`flex items-center gap-4 p-3 ${s.isActive ? '' : 'opacity-60'}`}>
              <div className="size-16 shrink-0 bg-sand">{s.image && <img src={imageUrl(s.image, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />}</div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl">
                  <span className="mr-2 text-sm italic text-taupe-ink">{String(s.sortOrder).padStart(2, '0')}</span>
                  {s.name}
                  {!s.isActive && <span className="ml-2 align-middle text-[0.65rem] uppercase tracking-[0.12em] text-ink-muted">Hidden</span>}
                </p>
                <p className="truncate text-sm text-ink-muted">{s.summary}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Btn variant="ghost" className="!p-2" aria-label={`Upload image for ${s.name}`} onClick={() => { setUploadFor(s.id); uploadRef.current?.click() }} loading={m.upload.isPending && uploadFor === s.id}>
                  <ImagePlus className="size-4" />
                </Btn>
                <Btn variant="ghost" className="!p-2" aria-label={s.isActive ? `Hide ${s.name}` : `Show ${s.name}`} onClick={() => m.save.mutate({ id: s.id, isActive: !s.isActive }, { onSuccess: () => toast(s.isActive ? 'Service hidden.' : 'Service visible.') })}>
                  {s.isActive ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Btn>
                <Btn variant="ghost" className="!p-2" aria-label={`Edit ${s.name}`} onClick={() => edit(s)}>
                  <Pencil className="size-4" />
                </Btn>
                {me.role !== 'editor' && (
                  <Btn variant="ghost" className="!p-2 text-danger" aria-label={`Delete ${s.name}`} onClick={() => setRemove(s)}>
                    <Trash2 className="size-4" />
                  </Btn>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={uploadRef}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file || !uploadFor) return
          m.upload.mutate({ id: uploadFor, file }, { onSuccess: () => toast('Image updated.'), onError: (err) => toast((err as Error).message, 'error') })
        }}
      />

      {draft && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-charcoal/40" onClick={() => setDraft(null)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-lg flex-col gap-5 overflow-y-auto bg-ivory p-6" role="dialog" aria-modal="true" aria-label={draft.id ? 'Edit service' : 'New service'} noValidate>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl">{draft.id ? 'Edit service' : 'New service'}</h2>
              <button type="button" aria-label="Close" onClick={() => setDraft(null)}><X className="size-5" /></button>
            </div>
            <Field label="Name *" error={errors.name} htmlFor="s-name"><Input id="s-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <Field label="Summary *" error={errors.summary} htmlFor="s-summary"><Textarea id="s-summary" className="min-h-16" maxLength={300} value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} /></Field>
            <Field label="Description" error={errors.description} htmlFor="s-desc"><Textarea id="s-desc" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
            <Field label="What’s included" hint="One per line." error={errors.deliverables} htmlFor="s-del"><Textarea id="s-del" value={draft.deliverables} onChange={(e) => setDraft({ ...draft, deliverables: e.target.value })} /></Field>
            <Field label="Image URL" hint="Paste an https URL, or use the upload button in the list after saving." error={errors.image} htmlFor="s-img"><Input id="s-img" value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} /></Field>
            <Field label="Sort order" htmlFor="s-sort"><Input id="s-sort" type="number" min={0} value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })} /></Field>
            <Toggle checked={draft.isActive} onChange={(v) => setDraft({ ...draft, isActive: v })} label="Visible on the website" />
            <div className="mt-auto flex gap-2 pt-4">
              <Btn type="submit" loading={m.save.isPending}>{draft.id ? 'Save' : 'Create'}</Btn>
              <Btn type="button" variant="ghost" onClick={() => setDraft(null)}>Cancel</Btn>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(remove)}
        title={`Delete “${remove?.name}”?`}
        body="Enquiries that referenced this service keep their details. Consider hiding the service instead."
        loading={m.remove.isPending}
        onClose={() => setRemove(null)}
        onConfirm={() => remove && m.remove.mutate(remove.id, { onSuccess: () => { toast('Service deleted.'); setRemove(null) }, onError: (err) => toast((err as Error).message, 'error') })}
      />
    </>
  )
}
