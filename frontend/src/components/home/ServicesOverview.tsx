import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '../../design-system/Button'
import { Reveal, SplitHeading } from '../../design-system/Reveal'
import { SectionLabel } from '../../design-system/SectionLabel'
import { imageUrl } from '../../lib/image'
import { useServices } from '../../lib/queries'
import { ErrorState, Skeleton } from '../ui/States'

const FEATURED = ['complete-home-interiors', 'kitchen-design', 'space-planning', '3d-visualization', 'turnkey-interior-solutions']

export function ServicesOverview() {
  const { data, isLoading, isError, refetch } = useServices()
  const [hovered, setHovered] = useState<string | null>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 200, damping: 30 })
  const sy = useSpring(y, { stiffness: 200, damping: 30 })

  const list = data ? FEATURED.map((s) => data.find((d) => d.slug === s)).filter((s) => s !== undefined) : []
  const services = list.length ? list : (data ?? []).slice(0, 5)
  const active = services.find((s) => s.slug === hovered)

  return (
    <section className="container-forma py-28 md:py-40" aria-labelledby="services-overview-heading">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-x-6">
        <div className="flex flex-col gap-8 lg:col-span-7">
          <SectionLabel index="04" title="Services" />
          <SplitHeading as="h2" text="From a single room to a *turnkey home*" className="type-h1" />
        </div>
        <Reveal className="lg:col-span-4 lg:col-start-9">
          <p className="text-ink-muted">
            Ten disciplines, one studio — so the plan, the material and the final cushion are all held by the same hands.
          </p>
        </Reveal>
      </div>

      {isError ? (
        <ErrorState className="mt-16" message="Our services could not be loaded." onRetry={() => refetch()} />
      ) : (
        <div
          className="relative mt-16 md:mt-24"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            x.set(e.clientX - r.left)
            y.set(e.clientY - r.top)
          }}
          onPointerLeave={() => setHovered(null)}
        >
          <ul className="border-b border-taupe/70">
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <li key={i} className="hairline-t py-9">
                    <Skeleton className="h-10 w-2/3" />
                  </li>
                ))
              : services.map((s, i) => (
                  <li key={s.slug} className="hairline-t">
                    <Reveal delay={i * 0.05} y={20}>
                      <Link
                        to={`/services#${s.slug}`}
                        onPointerEnter={() => setHovered(s.slug)}
                        onFocus={() => setHovered(s.slug)}
                        className="group grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-4 py-7 md:grid-cols-[6rem_1fr_minmax(0,22rem)_3rem] md:py-9"
                      >
                        <span className="type-index text-olive">{String(i + 1).padStart(2, '0')}</span>
                        <span className="type-h2 transition-transform duration-700 ease-out-soft group-hover:translate-x-3 group-hover:italic">
                          {s.name}
                        </span>
                        <span className="hidden text-sm text-ink-muted md:block">{s.summary}</span>
                        <ArrowRight strokeWidth={0.8} className="size-6 justify-self-end transition-transform duration-500 group-hover:translate-x-1" />
                      </Link>
                    </Reveal>
                  </li>
                ))}
          </ul>

          {/* Floating image preview follows the pointer (desktop) */}
          <AnimatePresence>
            {active?.image && (
              <motion.div
                key={active.slug}
                aria-hidden
                className="pointer-events-none absolute left-0 top-0 z-10 hidden h-64 w-52 -translate-x-1/2 -translate-y-1/2 overflow-hidden lg:block"
                style={{ x: sx, y: sy }}
                initial={{ opacity: 0, scale: 0.85, rotate: -3 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.4 }}
              >
                <img src={imageUrl(active.image, 480)} alt="" className="h-full w-full object-cover" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <Reveal className="mt-14">
        <ButtonLink to="/services" variant="outline">
          Explore all ten services
        </ButtonLink>
      </Reveal>
    </section>
  )
}
