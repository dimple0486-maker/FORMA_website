import { motion, useScroll, useSpring } from 'framer-motion'
import { useRef } from 'react'
import { CtaSection } from '../components/home/CtaSection'
import { Seo } from '../components/layout/Seo'
import { PageHeader } from '../components/ui/PageHeader'
import { processSteps } from '../content/site'
import { ButtonLink } from '../design-system/Button'
import { Picture } from '../design-system/Picture'
import { Reveal, SplitHeading } from '../design-system/Reveal'

export default function ProcessPage() {
  const ref = useRef<HTMLOListElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 70%', 'end 60%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })

  return (
    <>
      <Seo
        title="Design Process"
        description="FORMA's seven-stage design process: discovery, concept, space planning, 3D visualization, material selection, execution and final handover."
      />
      <PageHeader
        eyebrow="Design Process"
        title={'Seven stages,\n*no surprises.*'}
        intro="A clear, collaborative path from first conversation to the day we hand you the keys — with a sign-off at every stage."
        aside={
          <ButtonLink to="/contact?intent=consultation" variant="text">
            Book a discovery consultation
          </ButtonLink>
        }
      />

      <section className="container-forma pb-28 md:pb-40" aria-label="Process timeline">
        <ol ref={ref} className="relative">
          {/* Timeline spine */}
          <span aria-hidden className="absolute left-[1.15rem] top-0 h-full w-px bg-stone md:left-[calc(25%-0.75rem)]" />
          <motion.span
            aria-hidden
            className="absolute left-[1.15rem] top-0 h-full w-px origin-top bg-charcoal md:left-[calc(25%-0.75rem)]"
            style={{ scaleY: progress }}
          />

          {processSteps.map((step, i) => (
            <li key={step.n} className="relative grid gap-y-8 pb-24 pl-14 md:grid-cols-4 md:gap-x-6 md:pl-0 md:pb-36">
              {/* Node */}
              <span
                aria-hidden
                className="absolute left-[0.65rem] top-3 size-4 rounded-full border border-charcoal bg-ivory md:left-[calc(25%-1.25rem)]"
              />
              <div className="md:pr-10 md:text-right">
                <Reveal>
                  <span className="block font-display text-[clamp(3.5rem,2.5rem+4vw,7rem)] font-light leading-none text-taupe-ink">{step.n}</span>
                  <span className="mt-3 block type-label text-ink-muted">{step.duration}</span>
                </Reveal>
              </div>
              <div className="flex flex-col gap-6 md:col-span-2 md:pl-6">
                <SplitHeading as="h2" text={step.title} className="type-h1" />
                <Reveal>
                  <p className="type-lead text-ink-muted">{step.body}</p>
                </Reveal>
                <Reveal delay={0.1}>
                  <h3 className="type-label text-ink-muted">Outcomes</h3>
                  <ul className="mt-3">
                    {step.outputs.map((o) => (
                      <li key={o} className="border-t border-stone py-3 text-sm">
                        {o}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              </div>
              <Picture
                src={step.image}
                alt={`${step.title} stage`}
                aspect={i % 2 ? 'aspect-[4/5]' : 'aspect-[3/4]'}
                sizes="(min-width:768px) 22vw, 80vw"
                className="max-w-xs md:max-w-none"
              />
            </li>
          ))}
        </ol>
      </section>

      <CtaSection index="—" />
    </>
  )
}
