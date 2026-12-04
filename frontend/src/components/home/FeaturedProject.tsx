import { ButtonLink } from '../../design-system/Button'
import { Picture } from '../../design-system/Picture'
import { Reveal, SplitHeading } from '../../design-system/Reveal'
import { SectionLabel } from '../../design-system/SectionLabel'
import { useProject } from '../../lib/queries'
import type { ProjectSummary } from '../../lib/types'
import { SampleBadge, Skeleton } from '../ui/States'

export function FeaturedProject({ project }: { project: ProjectSummary | undefined }) {
  const { data: detail } = useProject(project?.slug)
  if (!project) return <Skeleton className="h-[80vh] w-full" />

  const meta = [
    ['Category', project.category.name],
    ['Location', project.location],
    ['Completed', String(project.year)],
    ...(project.areaSqft ? [['Area', `${project.areaSqft.toLocaleString('en-IN')} sq ft`]] : []),
    ...(detail?.materials?.length ? [['Key materials', detail.materials.slice(0, 2).join(', ')]] : []),
  ]

  return (
    <section className="bg-charcoal text-ivory" aria-labelledby="featured-heading">
      {project.coverImage && (
        <Picture
          src={project.coverImage.url}
          alt={project.coverImage.alt}
          className="h-[70svh] md:h-[90svh]"
          sizes="100vw"
          parallax
          reveal={false}
        />
      )}
      <div className="container-forma grid gap-y-14 pt-20 pb-28 md:pt-24 md:pb-36 lg:grid-cols-12 lg:gap-x-6">
        <div className="flex flex-col gap-8 lg:col-span-6">
          <SectionLabel index="05" title="Featured Project" tone="light" />
          <SplitHeading as="h2" text={project.title} className="type-display-l" />
          {project.isSample && <SampleBadge tone="light" />}
          <Reveal>
            <p className="type-lead max-w-lg text-stone">{project.summary}</p>
          </Reveal>
          <Reveal>
            <ButtonLink to={`/portfolio/${project.slug}`} variant="text" tone="light">
              View the project
            </ButtonLink>
          </Reveal>
        </div>
        <dl className="self-end lg:col-span-5 lg:col-start-8">
          {meta.map(([k, v], i) => (
            <Reveal key={k} delay={i * 0.06} y={12} className="flex items-baseline justify-between gap-6 border-t border-ink-muted py-5">
              <dt className="type-label text-taupe">{k}</dt>
              <dd className="text-right">{v}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  )
}
