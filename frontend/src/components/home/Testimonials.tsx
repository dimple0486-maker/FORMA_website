import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { ease } from '../../design-system/motion'
import { SectionLabel } from '../../design-system/SectionLabel'
import { useTestimonials } from '../../lib/queries'
import { Skeleton } from '../ui/States'

export function Testimonials() {
  const { data, isLoading, isError } = useTestimonials()
  const [i, setI] = useState(0)
  if (isError || (!isLoading && !data?.length)) return null
  const list = data ?? []
  const t = list[i % Math.max(list.length, 1)]
  const go = (d: number) => setI((v) => (v + d + list.length) % list.length)

  return (
    <section className="container-forma py-28 text-center md:py-40" aria-roledescription="carousel" aria-label="Client testimonials">
      <SectionLabel index="06" title="Client Words" className="justify-center" />
      <span aria-hidden className="mt-10 block font-display text-[7rem] leading-[0.6] text-taupe">
        “
      </span>
      <div className="mx-auto mt-6 flex min-h-[15rem] max-w-5xl items-center justify-center md:min-h-[13rem]">
        {isLoading || !t ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <AnimatePresence mode="wait">
            <motion.figure
              key={t.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.7, ease: ease.out }}
              aria-live="polite"
            >
              <blockquote className="font-display text-[clamp(1.75rem,1.2rem+2.4vw,3.5rem)] font-light italic leading-[1.15]">
                {t.quote}
              </blockquote>
              <figcaption className="mt-10">
                <span className="block">{t.author}</span>
                <span className="mt-1 block type-label text-ink-muted">
                  {t.context}
                  {t.isSample && ' · Sample testimonial'}
                </span>
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        )}
      </div>
      {list.length > 1 && (
        <div className="mt-12 flex items-center justify-center gap-6">
          <button type="button" onClick={() => go(-1)} aria-label="Previous testimonial" className="p-2 transition-transform hover:-translate-x-1">
            <ArrowLeft strokeWidth={1} className="size-5" />
          </button>
          <span className="type-index">{String(i + 1).padStart(2, '0')}</span>
          <span aria-hidden className="relative h-px w-20 bg-stone">
            <motion.span
              className="absolute inset-y-0 left-0 bg-charcoal"
              animate={{ width: `${((i + 1) / list.length) * 100}%` }}
              transition={{ duration: 0.6, ease: ease.out }}
            />
          </span>
          <span className="type-index text-taupe-ink">{String(list.length).padStart(2, '0')}</span>
          <button type="button" onClick={() => go(1)} aria-label="Next testimonial" className="p-2 transition-transform hover:translate-x-1">
            <ArrowRight strokeWidth={1} className="size-5" />
          </button>
        </div>
      )}
    </section>
  )
}
