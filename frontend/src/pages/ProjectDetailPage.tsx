import { clsx } from 'clsx'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Maximize2 } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useOverlayHeader } from '../components/layout/HeaderTheme'
import { Seo } from '../components/layout/Seo'
import { Lightbox } from '../components/ui/Lightbox'
import { PageLoader } from '../components/ui/PageLoader'
import { ErrorState, SampleBadge } from '../components/ui/States'
import { ButtonLink } from '../design-system/Button'
import { ease } from '../design-system/motion'
import { Picture } from '../design-system/Picture'
import { Reveal, SplitHeading } from '../design-system/Reveal'
import { SectionLabel } from '../design-system/SectionLabel'
import { ApiError } from '../lib/api'
import { track } from '../lib/analytics'
import { imageSrcSet, imageUrl } from '../lib/image'
import { useProject } from '../lib/queries'
import NotFoundPage from './NotFoundPage'

/** Gallery rhythm for images after the cover. */
const galleryLayout = [
  { col: 'md:col-span-12', aspect: 'aspect-[16/9]' },
  { col: 'md:col-span-5', aspect: 'aspect-[3/4]' },
  { col: 'md:col-span-7 md:mt-32', aspect: 'aspect-[4/3]' },
  { col: 'md:col-span-7', aspect: 'aspect-[4/3]' },
  { col: 'md:col-span-5 md:mt-24', aspect: 'aspect-[4/5]' },
]

export default function ProjectDetailPage() {
  const { slug } = useParams()
  const { data: project, isLoading, isError, error, refetch } = useProject(slug)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const heroRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '20%'])
  useOverlayHeader(Boolean(project))
  useEffect(() => {
    if (project) track('project_view', { entityType: 'project', entityId: project.slug })
  }, [project])

  if (isLoading) return <PageLoader />
  if (isError && error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (isError || !project)
    return (
      <div className="container-forma pt-40 pb-24">
        <ErrorState title="This project could not be loaded." onRetry={() => refetch()} />
      </div>
    )

  const cover = project.images[0] ?? project.coverImage
  const gallery = project.images.slice(1)
  const facts = [
    ['Category', project.category.name],
    ['Location', project.location],
    ['Completed', String(project.year)],
    ...(project.areaSqft ? [['Area', `${project.areaSqft.toLocaleString('en-IN')} sq ft`]] : []),
  ]

  return (
    <>
      <Seo title={project.title} description={project.summary} image={cover ? imageUrl(cover.url, 1200) : undefined} />

      <section ref={heroRef} className="relative h-[100svh] min-h-[600px] overflow-hidden bg-charcoal text-ivory">
        {cover && (
          <motion.img
            src={imageUrl(cover.url, 1920)}
            srcSet={imageSrcSet(cover.url)}
            sizes="100vw"
            alt={cover.alt}
            fetchPriority="high"
            style={{ y }}
            className="absolute inset-0 h-full w-full object-cover"
            initial={{ scale: 1.12 }}
            animate={{ scale: 1.03 }}
            transition={{ duration: 2.4, ease: ease.expo }}
          />
        )}
        <div aria-hidden className="absolute inset-0 bg-charcoal/35" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(to_top,rgba(36,36,33,0.7),transparent)]" />
        <div className="container-forma relative flex h-full flex-col justify-end pb-14 md:pb-20">
          <nav aria-label="Breadcrumb" className="anim-fade type-label text-ivory/80" style={{ '--d': '0.4s' } as CSSProperties}>
            <Link to="/portfolio" className="hover:text-ivory">
              Portfolio
            </Link>
            <span className="mx-3">/</span>
            <Link to={`/portfolio?category=${project.category.slug}`} className="hover:text-ivory">
              {project.category.name}
            </Link>
          </nav>
          <SplitHeading as="h1" immediate delay={0.3} text={project.title} className="mt-6 type-display-xl" />
          <div className="anim-fade-up mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ '--d': '0.7s' } as CSSProperties}>
            <span className="type-label">
              {project.location} · {project.year}
            </span>
            {project.isSample && <SampleBadge tone="light" />}
          </div>
        </div>
      </section>

      {/* Overview */}
      <section className="container-forma grid gap-y-14 py-24 md:py-36 lg:grid-cols-12 lg:gap-x-6">
        <dl className="lg:col-span-4">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-6 border-t border-stone py-4">
              <dt className="type-label text-ink-muted">{k}</dt>
              <dd className="text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="lg:col-span-7 lg:col-start-6">
          <Reveal>
            <p className="font-display text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] font-light leading-[1.2]">{project.summary}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-10 type-lead text-ink-muted">{project.description}</p>
          </Reveal>
        </div>
      </section>

      {/* Gallery */}
      {gallery.length > 0 && (
        <section className="container-forma pb-24 md:pb-36" aria-label={`${project.title} gallery`}>
          <div className="grid gap-6 md:grid-cols-12">
            {gallery.map((img, i) => {
              const l = galleryLayout[i % galleryLayout.length]
              return (
                <figure key={img.id ?? i} className={clsx('group relative', l.col)}>
                  <button
                    type="button"
                    onClick={() => setLightbox(i + 1)}
                    className="block w-full cursor-zoom-in text-left"
                    aria-label={`Open image ${i + 2} of ${project.images.length}: ${img.alt}`}
                  >
                    <Picture src={img.url} alt={img.alt} aspect={l.aspect} sizes="(min-width:768px) 60vw, 100vw" hoverZoom />
                    <span className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full bg-ivory/85 text-charcoal opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      <Maximize2 strokeWidth={1.25} className="size-4" />
                    </span>
                  </button>
                  <figcaption className="mt-3 text-sm text-ink-muted">{img.caption ?? img.alt}</figcaption>
                </figure>
              )
            })}
          </div>
          <div className="mt-10">
            <button type="button" onClick={() => setLightbox(0)} className="type-label underline-offset-8 hover:underline">
              View all {project.images.length} images full screen
            </button>
          </div>
        </section>
      )}

      {/* Concept + materials */}
      <section className="bg-white py-24 md:py-36">
        <div className="container-forma grid gap-y-14 lg:grid-cols-12 lg:gap-x-6">
          <div className="flex flex-col gap-8 lg:col-span-6">
            <SectionLabel index="01" title="Design Concept" />
            <Reveal>
              <p className="font-display text-[clamp(1.75rem,1.3rem+1.8vw,3rem)] font-light italic leading-[1.15]">{project.concept}</p>
            </Reveal>
          </div>
          <div className="flex flex-col gap-8 lg:col-span-5 lg:col-start-8">
            <SectionLabel index="02" title="Materials & Finishes" />
            <ul>
              {project.materials.map((m, i) => (
                <li key={m} className="border-t border-stone">
                  <Reveal delay={i * 0.05} y={10} className="flex items-baseline gap-5 py-4">
                    <span className="type-index text-taupe-ink">{String(i + 1).padStart(2, '0')}</span>
                    <span>{m}</span>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Enquire + next */}
      <section className="container-forma flex flex-col items-start gap-8 py-24 md:py-32">
        <p className="type-label text-olive">Inspired by {project.title}?</p>
        <h2 className="type-h1 max-w-3xl">Let’s talk about your space.</h2>
        <ButtonLink to={`/contact?project=${project.slug}`} variant="primary">
          Start a similar project
        </ButtonLink>
      </section>

      {project.next && project.next.slug !== project.slug && (
        <Link to={`/portfolio/${project.next.slug}`} className="group relative block h-[60svh] overflow-hidden bg-charcoal text-ivory">
          {project.next.coverImage && (
            <div aria-hidden className="absolute inset-0 opacity-60 transition-opacity duration-700 group-hover:opacity-80">
              <Picture src={project.next.coverImage.url} alt="" className="h-full w-full" sizes="100vw" reveal={false} hoverZoom />
            </div>
          )}
          <div className="container-forma relative flex h-full flex-col justify-center">
            <span className="type-label">Next project</span>
            <span className="mt-4 type-display-l transition-[font-style] group-hover:italic">{project.next.title}</span>
            <span className="mt-4 type-label text-ivory/80">{project.next.category.name}</span>
          </div>
        </Link>
      )}

      <Lightbox images={project.images} index={lightbox} onChange={setLightbox} title={project.title} />
    </>
  )
}
