import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'framer-motion'
import { useSearchParams } from 'react-router-dom'
import { CtaSection } from '../components/home/CtaSection'
import { Seo } from '../components/layout/Seo'
import { CategoryFilter } from '../components/portfolio/CategoryFilter'
import { ProjectCard, ProjectCardSkeleton } from '../components/portfolio/ProjectCard'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { ease } from '../design-system/motion'
import { track } from '../lib/analytics'
import { useCategories, useProjects } from '../lib/queries'

/**
 * Magazine rhythm: a repeating 5-item pattern of wide, tall and offset frames
 * rather than a uniform grid.
 */
const pattern = [
  { col: 'lg:col-span-7', aspect: 'aspect-[4/3]', offset: '', sizes: '(min-width:1024px) 56vw, 100vw' },
  { col: 'lg:col-span-4 lg:col-start-9', aspect: 'aspect-[4/5]', offset: 'lg:mt-40', sizes: '(min-width:1024px) 32vw, 100vw' },
  { col: 'lg:col-span-5 lg:col-start-2', aspect: 'aspect-[3/4]', offset: '', sizes: '(min-width:1024px) 40vw, 100vw' },
  { col: 'lg:col-span-5 lg:col-start-8', aspect: 'aspect-[4/5]', offset: 'lg:mt-28', sizes: '(min-width:1024px) 40vw, 100vw' },
  { col: 'lg:col-span-12', aspect: 'aspect-[21/9]', offset: '', sizes: '100vw' },
]

export default function PortfolioPage() {
  const [params, setParams] = useSearchParams()
  const active = params.get('category')
  const categories = useCategories()
  const all = useProjects()
  const filtered = useProjects({ category: active ?? undefined })

  const counts = (all.data ?? []).reduce<Record<string, number>>((acc, p) => {
    acc[p.category.slug] = (acc[p.category.slug] ?? 0) + 1
    return acc
  }, {})
  const activeName = categories.data?.find((c) => c.slug === active)?.name

  const setCategory = (slug: string | null) => {
    const next = new URLSearchParams(params)
    if (slug) next.set('category', slug)
    else next.delete('category')
    setParams(next, { replace: true, preventScrollReset: true })
    track('filter_used', { label: slug ?? 'all' })
  }

  const list = filtered.data ?? []

  return (
    <>
      <Seo
        title={activeName ? `${activeName} — Portfolio` : 'Portfolio'}
        description="Selected interiors by FORMA: residences, luxury apartments, villas, commercial spaces, hospitality and minimalist interiors."
      />
      <PageHeader
        eyebrow="Portfolio"
        title={'A *curated* archive\nof rooms'}
        intro="Residences, villas, workplaces and hospitality — each shaped around the people who use them. Projects shown are sample concept studies."
      />

      <div className="sticky top-[72px] z-30 border-y border-stone/70 bg-ivory/90 backdrop-blur-md lg:top-[88px]">
        <div className="container-forma min-h-[3.75rem] pt-5">
          {categories.isLoading ? (
            <Skeleton className="mb-5 h-6 w-2/3" />
          ) : categories.data ? (
            <CategoryFilter categories={categories.data} active={active} counts={counts} total={all.data?.length} onChange={setCategory} />
          ) : null}
        </div>
      </div>

      <section className="container-forma py-16 md:py-24" aria-live="polite" aria-busy={filtered.isFetching}>
        {filtered.isError ? (
          <ErrorState message="The portfolio could not be loaded." onRetry={() => filtered.refetch()} />
        ) : filtered.isLoading ? (
          <div className="grid gap-y-16 md:grid-cols-2 md:gap-x-6 lg:grid-cols-12 lg:gap-y-28">
            {pattern.slice(0, 4).map((s, i) => (
              <ProjectCardSkeleton key={i} aspect={s.aspect} className={clsx(s.col, s.offset)} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState title="No projects in this category yet." body="Try another category, or view all of our work." />
        ) : (
          // initial={false}: the prerendered grid is visible at first paint; filter changes still animate.
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active ?? 'all'}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.6, ease: ease.out }}
              className="grid gap-y-16 md:grid-cols-2 md:gap-x-6 lg:grid-cols-12 lg:gap-y-28"
            >
              {list.map((p, i) => {
                const s = pattern[i % pattern.length]
                const wide = s.col.includes('col-span-12')
                return (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    index={i}
                    headingLevel="h2"
                    priority={i === 0}
                    aspect={s.aspect}
                    sizes={s.sizes}
                    className={clsx(s.col, s.offset, wide && 'md:col-span-2')}
                  />
                )
              })}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      <CtaSection index="—" />
    </>
  )
}
