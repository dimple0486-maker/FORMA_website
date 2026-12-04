import { clsx } from 'clsx'
import { ButtonLink } from '../../design-system/Button'
import { Reveal, SplitHeading } from '../../design-system/Reveal'
import { SectionLabel } from '../../design-system/SectionLabel'
import type { ProjectSummary } from '../../lib/types'
import { ProjectCard, ProjectCardSkeleton } from '../portfolio/ProjectCard'
import { ErrorState } from '../ui/States'

/** Editorial, asymmetric layout: four slots with varied spans, ratios and offsets. */
const slots = [
  { col: 'lg:col-span-8', aspect: 'aspect-[16/11]', offset: '', sizes: '(min-width: 1024px) 62vw, 100vw' },
  { col: 'lg:col-span-4', aspect: 'aspect-[4/5]', offset: 'lg:mt-48', sizes: '(min-width: 1024px) 30vw, 100vw' },
  { col: 'lg:col-span-4 lg:col-start-2', aspect: 'aspect-[3/4]', offset: '', sizes: '(min-width: 1024px) 30vw, 100vw' },
  { col: 'lg:col-span-6 lg:col-start-7', aspect: 'aspect-[4/3]', offset: 'lg:mt-36', sizes: '(min-width: 1024px) 48vw, 100vw' },
]

interface Props {
  projects: ProjectSummary[] | undefined
  loading: boolean
  error: boolean
  onRetry: () => void
}

export function SelectedWork({ projects, loading, error, onRetry }: Props) {
  return (
    <section className="container-forma pb-28 md:pb-40" aria-labelledby="selected-work-heading">
      <div className="flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-8">
          <SectionLabel index="02" title="Selected Work" />
          <SplitHeading as="h2" text="Rooms with a *point of view*" className="type-h1 max-w-3xl" />
        </div>
        <Reveal>
          <ButtonLink to="/portfolio" variant="text">
            View all projects
          </ButtonLink>
        </Reveal>
      </div>

      {error ? (
        <ErrorState className="mt-16" message="Our portfolio is temporarily unavailable." onRetry={onRetry} />
      ) : (
        <div className="mt-16 grid gap-y-16 md:mt-24 md:grid-cols-2 md:gap-x-6 lg:grid-cols-12 lg:gap-y-28">
          {loading || !projects
            ? slots.map((s, i) => <ProjectCardSkeleton key={i} aspect={s.aspect} className={clsx(s.col, s.offset)} />)
            : projects.slice(0, 4).map((p, i) => {
                const s = slots[i]
                return <ProjectCard key={p.id} project={p} aspect={s.aspect} sizes={s.sizes} className={clsx(s.col, s.offset)} />
              })}
        </div>
      )}
    </section>
  )
}
