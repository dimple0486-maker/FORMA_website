import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { imageUrl } from '../../lib/image'
import { useAdminProjects, useDeleteProject, type AdminProject, type Me } from '../api'
import { fmtDate } from '../labels'
import { Btn, ConfirmDialog, Empty, ErrorBox, Loading, PageTitle, Select, useToast } from '../ui'

export default function ProjectsPage() {
  const me = useOutletContext<Me>()
  const { data, isLoading, isError, error, refetch } = useAdminProjects()
  const del = useDeleteProject()
  const toast = useToast()
  const [filter, setFilter] = useState('')
  const [pending, setPending] = useState<AdminProject | null>(null)
  const list = (data ?? []).filter((p) => !filter || p.status === filter)

  return (
    <>
      <PageTitle
        title="Portfolio"
        subtitle={data ? `${data.filter((p) => p.status === 'published').length} published · ${data.filter((p) => p.status === 'draft').length} drafts` : undefined}
        actions={
          <Link to="/admin/projects/new" className="inline-flex items-center gap-2 bg-charcoal px-4 py-2.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-ivory hover:bg-olive">
            <Plus className="size-3.5" /> New project
          </Link>
        }
      />
      <div className="mb-5 w-48">
        <Select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All projects</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </Select>
      </div>

      {isLoading ? (
        <Loading />
      ) : isError ? (
        <ErrorBox error={error} onRetry={() => refetch()} />
      ) : list.length === 0 ? (
        <Empty>No projects yet. Create your first project to start the portfolio.</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <li key={p.id} className="flex flex-col border border-stone bg-white">
              <div className="relative aspect-[4/3] bg-sand">
                {p.coverImage && <img src={imageUrl(p.coverImage.url, 768)} alt="" className="h-full w-full object-cover" loading="lazy" />}
                <span className={`absolute left-3 top-3 px-2 py-1 text-[0.65rem] uppercase tracking-[0.12em] ${p.status === 'published' ? 'bg-ivory text-charcoal' : 'bg-charcoal text-ivory'}`}>{p.status}</span>
                {p.featured && <span className="absolute right-3 top-3 bg-olive px-2 py-1 text-[0.65rem] uppercase tracking-[0.12em] text-ivory">Featured</span>}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <h2 className="font-display text-2xl">{p.title}</h2>
                <p className="text-xs text-ink-muted">
                  {p.category.name} · {p.location} · {p.year}
                </p>
                <p className="text-xs text-ink-muted">
                  {p.imageCount} image{p.imageCount === 1 ? '' : 's'} · updated {fmtDate(p.updatedAt)}
                  {p.isSample && ' · sample'}
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Link to={`/admin/projects/${p.id}`} className="inline-flex items-center gap-1.5 border border-charcoal/80 px-3 py-2 text-[0.65rem] uppercase tracking-[0.14em] hover:bg-charcoal hover:text-ivory">
                    <Pencil className="size-3" /> Edit
                  </Link>
                  {p.status === 'published' && (
                    <a href={`/portfolio/${p.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 px-3 py-2 text-[0.65rem] uppercase tracking-[0.14em] hover:bg-sand">
                      <ExternalLink className="size-3" /> View
                    </a>
                  )}
                  {me.role !== 'editor' && (
                    <Btn variant="ghost" className="ml-auto !px-3 !py-2 text-danger" onClick={() => setPending(p)} aria-label={`Delete ${p.title}`}>
                      <Trash2 className="size-3.5" />
                    </Btn>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        title={`Delete “${pending?.title}”?`}
        body="The project and all of its images will be permanently removed from the website and database."
        loading={del.isPending}
        onClose={() => setPending(null)}
        onConfirm={() =>
          pending &&
          del.mutate(pending.id, {
            onSuccess: () => {
              toast(`“${pending.title}” deleted.`)
              setPending(null)
            },
            onError: (err) => toast((err as Error).message, 'error'),
          })
        }
      />
    </>
  )
}
