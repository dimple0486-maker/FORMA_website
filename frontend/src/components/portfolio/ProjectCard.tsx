import { clsx } from 'clsx'
import { Link } from 'react-router-dom'
import { Picture } from '../../design-system/Picture'
import { Reveal } from '../../design-system/Reveal'
import type { ProjectSummary } from '../../lib/types'
import { SampleBadge, Skeleton } from '../ui/States'
import { ViewCursor } from '../ui/ViewCursor'

interface Props {
  project: ProjectSummary
  aspect?: string
  sizes?: string
  className?: string
  index?: number
  /** Heading level for the title — h2 on the Portfolio page (directly under the h1), h3 inside sections. */
  headingLevel?: 'h2' | 'h3'
  /** Above-the-fold card: fetch its image eagerly at high priority (it is the largest paint). */
  priority?: boolean
}

export function ProjectCard({ project, aspect = 'aspect-[4/5]', sizes = '(min-width: 1024px) 40vw, 100vw', className, index, headingLevel = 'h3', priority = false }: Props) {
  const Heading = headingLevel
  return (
    <article className={clsx('group', className)}>
      <Link to={`/portfolio/${project.slug}`} className="block">
        <ViewCursor>
          {project.coverImage ? (
            <Picture src={project.coverImage.url} alt={project.coverImage.alt} aspect={aspect} sizes={sizes} hoverZoom priority={priority} />
          ) : (
            <div className={clsx('bg-sand', aspect)} />
          )}
        </ViewCursor>
        <Reveal y={16} className="mt-5 flex items-start justify-between gap-6">
          <div>
            <Heading className="type-h3 transition-[font-style] duration-300 group-hover:italic">
              {index !== undefined && <span className="mr-3 type-index text-taupe-ink">{String(index + 1).padStart(2, '0')}</span>}
              {project.title}
            </Heading>
            {project.isSample && <SampleBadge className="mt-2" />}
          </div>
          <p className="shrink-0 pt-2 text-right type-label text-ink-muted">
            {project.category.name}
            <br />
            {project.location.split(',')[0]} · {project.year}
          </p>
        </Reveal>
      </Link>
    </article>
  )
}

export function ProjectCardSkeleton({ aspect = 'aspect-[4/5]', className }: { aspect?: string; className?: string }) {
  return (
    <div className={className} aria-hidden>
      <Skeleton className={aspect} />
      <div className="mt-5 flex justify-between">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
  )
}
