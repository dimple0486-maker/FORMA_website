import { ArrowDown, ArrowLeft, ArrowUp, ImagePlus, Link2, Star, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { imageUrl } from '../../lib/image'
import { useAdminCategories, useAdminProject, useProjectImages, useSaveProject, type AdminProjectDetail, type ProjectInput } from '../api'
import { Btn, ConfirmDialog, ErrorBox, Field, fieldErrors, Input, Loading, PageTitle, Panel, Select, Textarea, Toggle, useToast } from '../ui'

const empty: ProjectInput = {
  title: '',
  slug: '',
  categorySlug: '',
  location: '',
  year: new Date().getFullYear(),
  areaSqft: null,
  summary: '',
  description: '',
  concept: '',
  materials: [],
  featured: false,
  isSample: false,
  status: 'draft',
  sortOrder: 0,
}

function toForm(p: AdminProjectDetail): ProjectInput {
  return {
    title: p.title,
    slug: p.slug,
    categorySlug: p.category.slug,
    location: p.location,
    year: p.year,
    areaSqft: p.areaSqft,
    summary: p.summary,
    description: p.description,
    concept: p.concept,
    materials: p.materials,
    featured: p.featured,
    isSample: p.isSample,
    status: p.status,
    sortOrder: p.sortOrder,
  }
}

export default function ProjectEditPage() {
  const params = useParams()
  const id = params.id && params.id !== 'new' ? Number(params.id) : null
  const navigate = useNavigate()
  const toast = useToast()
  const project = useAdminProject(id)
  const categories = useAdminCategories()
  const save = useSaveProject(id)
  const [form, setForm] = useState<ProjectInput>(empty)
  const [materialsText, setMaterialsText] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (project.data) {
      setForm(toForm(project.data))
      setMaterialsText(project.data.materials.join('\n'))
    }
  }, [project.data])

  if (id && project.isLoading) return <Loading />
  if (id && project.isError) return <ErrorBox error={project.error} onRetry={() => project.refetch()} />

  const set = <K extends keyof ProjectInput>(k: K, v: ProjectInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrors({})
    const body: Partial<ProjectInput> = {
      ...form,
      slug: form.slug || undefined,
      materials: materialsText.split('\n').map((m) => m.trim()).filter(Boolean),
      areaSqft: form.areaSqft ? Number(form.areaSqft) : null,
    }
    save.mutate(body, {
      onSuccess: (p) => {
        toast(id ? 'Project saved.' : 'Project created. Now add photographs.')
        if (!id) navigate(`/admin/projects/${p.id}`, { replace: true })
      },
      onError: (err) => {
        setErrors(fieldErrors(err))
        toast((err as Error).message, 'error')
      },
    })
  }

  return (
    <>
      <Link to="/admin/projects" className="mb-6 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-ink-muted hover:text-charcoal">
        <ArrowLeft className="size-3.5" /> Portfolio
      </Link>
      <PageTitle
        title={id ? form.title || 'Edit project' : 'New project'}
        subtitle={id && project.data ? (form.status === 'published' ? <a className="underline underline-offset-4" href={`/portfolio/${project.data.slug}`} target="_blank" rel="noopener">View on website</a> : 'Draft — not visible on the website') : 'Fill in the details, save, then upload photographs.'}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
          <Panel title="Details">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Title *" error={errors.title} htmlFor="p-title" className="md:col-span-2">
                <Input id="p-title" value={form.title} onChange={(e) => set('title', e.target.value)} required aria-invalid={!!errors.title} />
              </Field>
              <Field label="URL slug" error={errors.slug} hint="Leave blank to generate from the title." htmlFor="p-slug">
                <Input id="p-slug" value={form.slug} onChange={(e) => set('slug', e.target.value.toLowerCase())} placeholder="e.g. casa-alba" aria-invalid={!!errors.slug} />
              </Field>
              <Field label="Category *" error={errors.categorySlug} htmlFor="p-cat">
                <Select id="p-cat" value={form.categorySlug} onChange={(e) => set('categorySlug', e.target.value)} aria-invalid={!!errors.categorySlug}>
                  <option value="">Choose…</option>
                  {categories.data?.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Location *" error={errors.location} htmlFor="p-loc">
                <Input id="p-loc" value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Neighbourhood, City" aria-invalid={!!errors.location} />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Completion year *" error={errors.year} htmlFor="p-year">
                  <Input id="p-year" type="number" value={form.year} onChange={(e) => set('year', Number(e.target.value))} aria-invalid={!!errors.year} />
                </Field>
                <Field label="Area (sq ft)" error={errors.areaSqft} htmlFor="p-area">
                  <Input id="p-area" type="number" value={form.areaSqft ?? ''} onChange={(e) => set('areaSqft', e.target.value ? Number(e.target.value) : null)} />
                </Field>
              </div>
              <Field label="Summary *" error={errors.summary} hint="One or two sentences shown on cards and at the top of the project page." htmlFor="p-summary" className="md:col-span-2">
                <Textarea id="p-summary" value={form.summary} onChange={(e) => set('summary', e.target.value)} maxLength={400} className="min-h-20" aria-invalid={!!errors.summary} />
              </Field>
              <Field label="Project description" error={errors.description} htmlFor="p-desc" className="md:col-span-2">
                <Textarea id="p-desc" value={form.description} onChange={(e) => set('description', e.target.value)} className="min-h-36" />
              </Field>
              <Field label="Design concept" error={errors.concept} htmlFor="p-concept" className="md:col-span-2">
                <Textarea id="p-concept" value={form.concept} onChange={(e) => set('concept', e.target.value)} />
              </Field>
              <Field label="Materials & finishes" hint="One per line." error={errors.materials} htmlFor="p-mat" className="md:col-span-2">
                <Textarea id="p-mat" value={materialsText} onChange={(e) => setMaterialsText(e.target.value)} placeholder={'Honed travertine floors\nSmoked oak joinery'} />
              </Field>
            </div>
          </Panel>

          <Panel title="Publishing">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Status" htmlFor="p-status">
                <Select id="p-status" value={form.status} onChange={(e) => set('status', e.target.value as 'draft' | 'published')}>
                  <option value="draft">Draft — hidden</option>
                  <option value="published">Published — live on website</option>
                </Select>
              </Field>
              <Field label="Sort order" hint="Lower numbers appear first." htmlFor="p-sort">
                <Input id="p-sort" type="number" min={0} value={form.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value))} />
              </Field>
              <Toggle checked={form.featured} onChange={(v) => set('featured', v)} label="Featured" hint="Highlighted on the home page." />
              <Toggle checked={form.isSample} onChange={(v) => set('isSample', v)} label="Sample / concept study" hint="Shows a “Concept study” label so it isn’t mistaken for a client commission." />
            </div>
          </Panel>

          <div className="flex gap-3">
            <Btn type="submit" loading={save.isPending}>
              {id ? 'Save changes' : 'Create project'}
            </Btn>
            <Link to="/admin/projects" className="px-4 py-2.5 text-[0.7rem] uppercase tracking-[0.14em] hover:bg-sand">
              Cancel
            </Link>
          </div>
        </form>

        {id && project.data ? (
          <ImageManager projectId={id} images={project.data.images} />
        ) : (
          <Panel title="Photographs">
            <p className="text-sm text-ink-muted">Save the project first, then upload photographs here.</p>
          </Panel>
        )}
      </div>
    </>
  )
}

function ImageManager({ projectId, images }: { projectId: number; images: AdminProjectDetail['images'] }) {
  const ops = useProjectImages(projectId)
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [url, setUrl] = useState('')
  const [remove, setRemove] = useState<number | null>(null)
  const err = (e: unknown) => toast((e as Error).message, 'error')

  const upload = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    if (!files.length) return
    const tooBig = files.find((f) => f.size > 10 * 1024 * 1024)
    if (tooBig) return toast(`“${tooBig.name}” is larger than 10 MB.`, 'error')
    ops.upload.mutate(files, { onSuccess: (r) => toast(`${r.length} image${r.length === 1 ? '' : 's'} uploaded.`), onError: err })
  }

  const move = (index: number, dir: -1 | 1) => {
    const ids = images.map((i) => i.id)
    const j = index + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[index], ids[j]] = [ids[j], ids[index]]
    ops.reorder.mutate(ids, { onError: err })
  }
  const makeCover = (index: number) => {
    const ids = images.map((i) => i.id)
    const [img] = ids.splice(index, 1)
    ops.reorder.mutate([img, ...ids], { onSuccess: () => toast('Cover image updated.'), onError: err })
  }

  return (
    <Panel title={`Photographs (${images.length})`}>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          upload(e.dataTransfer.files)
        }}
        className={`flex flex-col items-center gap-2 border border-dashed px-4 py-8 text-center text-sm transition-colors ${dragging ? 'border-charcoal bg-sand' : 'border-taupe'}`}
      >
        <ImagePlus strokeWidth={1} className="size-8 text-ink-muted" />
        <p>Drag photographs here, or</p>
        <Btn variant="secondary" onClick={() => fileRef.current?.click()} loading={ops.upload.isPending}>
          Choose files
        </Btn>
        <p className="text-xs text-ink-muted">JPEG, PNG, WebP or AVIF · up to 10 MB each · min 400×300 px. Images are optimised and metadata is removed.</p>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
      </div>

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!url) return
          ops.addUrl.mutate({ url, alt: '' }, { onSuccess: () => { setUrl(''); toast('Image added.') }, onError: err })
        }}
      >
        <label className="sr-only" htmlFor="img-url">Image URL</label>
        <Input id="img-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="…or paste an https image URL" />
        <Btn type="submit" variant="ghost" loading={ops.addUrl.isPending} aria-label="Add image from URL">
          <Link2 className="size-4" />
        </Btn>
      </form>

      <ul className="mt-5 flex flex-col gap-3">
        {images.map((img, i) => (
          <li key={img.id} className="flex gap-3 border border-stone p-2">
            <div className="relative size-20 shrink-0 bg-sand">
              <img src={imageUrl(img.url, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />
              {i === 0 && <span className="absolute left-1 top-1 bg-charcoal px-1.5 py-0.5 text-[0.55rem] uppercase tracking-[0.1em] text-ivory">Cover</span>}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <label className="sr-only" htmlFor={`alt-${img.id}`}>Alt text</label>
              <input
                id={`alt-${img.id}`}
                defaultValue={img.alt}
                placeholder="Describe the image (alt text)"
                maxLength={240}
                className="w-full border-b border-stone bg-transparent py-1 text-xs outline-none focus:border-charcoal"
                onBlur={(e) => e.target.value !== img.alt && ops.update.mutate({ id: img.id, alt: e.target.value }, { onSuccess: () => toast('Alt text saved.'), onError: err })}
              />
              <div className="mt-auto flex items-center gap-1">
                <Btn variant="ghost" className="!p-1.5" onClick={() => move(i, -1)} disabled={i === 0 || ops.reorder.isPending} aria-label="Move up"><ArrowUp className="size-3.5" /></Btn>
                <Btn variant="ghost" className="!p-1.5" onClick={() => move(i, 1)} disabled={i === images.length - 1 || ops.reorder.isPending} aria-label="Move down"><ArrowDown className="size-3.5" /></Btn>
                {i > 0 && <Btn variant="ghost" className="!p-1.5" onClick={() => makeCover(i)} aria-label="Make cover image"><Star className="size-3.5" /></Btn>}
                <Btn variant="ghost" className="ml-auto !p-1.5 text-danger" onClick={() => setRemove(img.id)} aria-label="Delete image"><Trash2 className="size-3.5" /></Btn>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={remove !== null}
        title="Delete this image?"
        body="It will be removed from the project gallery."
        loading={ops.remove.isPending}
        onClose={() => setRemove(null)}
        onConfirm={() => remove !== null && ops.remove.mutate(remove, { onSuccess: () => { setRemove(null); toast('Image deleted.') }, onError: err })}
      />
    </Panel>
  )
}
