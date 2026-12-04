import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef, type CSSProperties } from 'react'
import { images } from '../../content/site'
import { ButtonLink } from '../../design-system/Button'
import { ease } from '../../design-system/motion'
import { SplitHeading } from '../../design-system/Reveal'
import { imageSrcSet, imageUrl } from '../../lib/image'

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '18%'])
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0])

  return (
    <section ref={ref} className="relative h-[100svh] min-h-[640px] overflow-hidden bg-charcoal text-ivory" aria-label="Introduction">
      <motion.div className="absolute inset-0" style={{ y }}>
        <motion.img
          src={imageUrl(images.hero, 1920)}
          srcSet={imageSrcSet(images.hero)}
          sizes="100vw"
          alt="Warm minimalist living room with sculptural lounge chairs, linen curtains and dried palms"
          fetchPriority="high"
          className="h-full w-full object-cover"
          initial={{ scale: 1.15 }}
          animate={{ scale: 1.04 }}
          transition={{ duration: 2.6, ease: ease.expo }}
        />
      </motion.div>
      <div aria-hidden className="absolute inset-0 bg-charcoal/40" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(to_top,rgba(36,36,33,0.55),transparent)]" />

      <motion.div style={{ opacity: fade }} className="container-forma relative flex h-full flex-col justify-end pb-14 md:pb-20 lg:pb-24">
        <div className="grid items-end gap-10 lg:grid-cols-12">
          <SplitHeading
            as="h1"
            immediate
            delay={0.35}
            text={'Spaces That\nFeel Like *You.*'}
            className="type-display-xl lg:col-span-8"
          />
          <div className="anim-fade-up flex flex-col gap-8 lg:col-span-4 lg:pb-4" style={{ '--d': '0.5s' } as CSSProperties}>
            <p className="type-lead max-w-md text-ivory/90">
              FORMA is an interior architecture studio crafting calm, material-rich homes, villas and workplaces across India.
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
              <ButtonLink to="/portfolio" variant="primary" tone="light">
                Explore our work
              </ButtonLink>
              <ButtonLink to="/contact" variant="text" tone="light">
                Start your project
              </ButtonLink>
            </div>
          </div>
        </div>
      </motion.div>

      <div
        aria-hidden
        className="anim-fade absolute bottom-6 right-[clamp(1.25rem,0.5rem+3.2vw,3rem)] hidden flex-col items-center gap-3 md:flex"
        style={{ '--d': '1.8s' } as CSSProperties}
      >
        <span className="type-label [writing-mode:vertical-rl]">Scroll</span>
        <span className="relative h-14 w-px overflow-hidden bg-ivory/25">
          <motion.span
            className="absolute inset-x-0 top-0 h-1/2 bg-ivory"
            animate={{ y: ['-100%', '200%'] }}
            transition={{ duration: 2, repeat: Infinity, ease: ease.inOut }}
          />
        </span>
      </div>
    </section>
  )
}
