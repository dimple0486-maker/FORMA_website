import { clsx } from 'clsx'
import { useLenis } from 'lenis/react'
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { CtaSection } from '../components/home/CtaSection'
import { Seo } from '../components/layout/Seo'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, Skeleton } from '../components/ui/States'
import { ButtonLink } from '../design-system/Button'
import { Picture } from '../design-system/Picture'
import { Reveal, SplitHeading } from '../design-system/Reveal'
import { useServices } from '../lib/queries'

export default function ServicesPage() {
  const { data, isLoading, isError, refetch } = useServices()
  const { hash } = useLocation()
  const lenis = useLenis()

  // Deep-link to a service (e.g. /services#kitchen-design) once content is rendered.
  useEffect(() => {
    if (!hash || !data) return
    const el = document.getElementById(hash.slice(1))
    if (!el) return
    const t = setTimeout(() => (lenis ? lenis.scrollTo(el, { offset: -110 }) : el.scrollIntoView()), 400)
    return () => clearTimeout(t)
  }, [hash, data, lenis])

  return (
    <>
      <Seo
        title="Services"
        description="Complete home interiors, living, bedroom, kitchen and bathroom design, office interiors, space planning, 3D visualization, furniture and material selection, and turnkey delivery."
      />
      <PageHeader
        eyebrow="Services"
        title={'Ten disciplines,\n*one studio.*'}
        intro="Engage us for a single room or an entire home. Every service is delivered by the same team that will see it built."
      />

      {/* Index */}
      {!data && !isError && (
        // Same footprint as the index below, so content doesn't jump when it loads.
        <div aria-hidden className="container-forma pb-20">
          <div className="grid gap-x-6 border-t border-stone pt-6 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <Skeleton key={i} className="my-2 h-5 w-3/4" />
            ))}
          </div>
        </div>
      )}
      {data && (
        <nav aria-label="Services index" className="container-forma pb-20">
          <ol className="grid gap-x-6 border-t border-stone pt-6 sm:grid-cols-2 lg:grid-cols-5">
            {data.map((s, i) => (
              <li key={s.slug}>
                <a href={`#${s.slug}`} className="group flex items-baseline gap-3 py-2 text-sm">
                  <span className="type-index text-taupe-ink">{String(i + 1).padStart(2, '0')}</span>
                  <span className="underline-offset-4 group-hover:underline">{s.name}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="container-forma pb-24">
        {isError ? (
          <ErrorState message="Our services could not be loaded." onRetry={() => refetch()} />
        ) : isLoading || !data ? (
          <div className="flex flex-col gap-24">
            {[0, 1].map((i) => (
              <div key={i} className="grid gap-10 lg:grid-cols-2">
                <Skeleton className="aspect-[4/3]" />
                <div className="flex flex-col gap-4">
                  <Skeleton className="h-12 w-2/3" />
                  <Skeleton className="h-24 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          data.map((s, i) => {
            const flip = i % 2 === 1
            return (
              <article
                key={s.slug}
                id={s.slug}
                aria-labelledby={`${s.slug}-title`}
                className="grid scroll-mt-32 items-center gap-y-10 border-t border-stone py-20 md:py-28 lg:grid-cols-12 lg:gap-x-6"
              >
                {s.image && (
                  <Picture
                    src={s.image}
                    alt={`${s.name} by FORMA`}
                    aspect={flip ? 'aspect-[4/5]' : 'aspect-[4/3]'}
                    sizes="(min-width:1024px) 45vw, 100vw"
                    priority={i === 0}
                    className={clsx(flip ? 'lg:col-span-5 lg:col-start-8 lg:row-start-1' : 'lg:col-span-6')}
                  />
                )}
                <div className={clsx('flex flex-col gap-7', flip ? 'lg:col-span-6 lg:col-start-1 lg:row-start-1' : 'lg:col-span-5 lg:col-start-8')}>
                  <span className="type-index text-olive">{String(i + 1).padStart(2, '0')}</span>
                  <SplitHeading as="h2" text={s.name} className="type-h1" />
                  <Reveal>
                    <p className="font-display text-2xl font-light italic leading-snug">{s.summary}</p>
                  </Reveal>
                  <Reveal delay={0.05}>
                    <p className="text-ink-muted">{s.description}</p>
                  </Reveal>
                  {s.deliverables.length > 0 && (
                    <Reveal delay={0.1}>
                      <h3 className="type-label text-ink-muted">What’s included</h3>
                      <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
                        {s.deliverables.map((d) => (
                          <li key={d} className="border-t border-stone py-3 text-sm">
                            {d}
                          </li>
                        ))}
                      </ul>
                    </Reveal>
                  )}
                  <Reveal delay={0.15}>
                    <ButtonLink to={`/contact?service=${s.slug}`} variant="outline">
                      Enquire about this service
                    </ButtonLink>
                  </Reveal>
                </div>
              </article>
            )
          })
        )}
      </div>

      <CtaSection index="—" />
    </>
  )
}
