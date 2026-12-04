import { clsx } from 'clsx'
import { motion, useScroll, useTransform } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { imageSrcSet, imageUrl } from '../lib/image'
import { duration, ease, viewportOnce } from './motion'

interface PictureProps {
  src: string
  alt: string
  /** CSS sizes attribute, e.g. "(min-width: 1024px) 50vw, 100vw". */
  sizes?: string
  className?: string
  imgClassName?: string
  /** Aspect ratio wrapper, e.g. "aspect-[4/5]". Omit when the parent sizes the image. */
  aspect?: string
  /** Clip-path reveal when scrolled into view. */
  reveal?: boolean
  /** Subtle vertical parallax on scroll (image is overscaled to avoid gaps). */
  parallax?: boolean
  priority?: boolean
  hoverZoom?: boolean
}

/**
 * Editorial image: responsive srcset, skeleton while loading, optional
 * clip-path reveal and parallax. Never shows layout shift (aspect wrapper).
 */
export function Picture({
  src,
  alt,
  sizes = '100vw',
  className,
  imgClassName,
  aspect,
  reveal = true,
  parallax = false,
  priority = false,
  hoverZoom = false,
}: PictureProps) {
  const ref = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState(false)
  // Prerendered images can finish loading before hydration, when onLoad never fires.
  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true)
  }, [])
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%'])
  // Reduced motion is handled globally by <MotionConfig reducedMotion="user">.
  const doReveal = reveal
  const doParallax = parallax

  return (
    <motion.div
      ref={ref}
      className={clsx('relative overflow-hidden', !loaded && 'skeleton', aspect, className)}
      initial={doReveal ? { clipPath: 'inset(12% 8% 12% 8%)' } : false}
      whileInView={doReveal ? { clipPath: 'inset(0% 0% 0% 0%)' } : undefined}
      viewport={viewportOnce}
      transition={{ duration: duration.reveal, ease: ease.expo }}
    >
      <motion.img
        ref={imgRef}
        src={imageUrl(src, 1440)}
        srcSet={imageSrcSet(src)}
        sizes={sizes}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        onLoad={() => setLoaded(true)}
        style={doParallax ? { y, scale: 1.14 } : undefined}
        initial={doReveal ? { scale: 1.12 } : false}
        whileInView={doReveal && !doParallax ? { scale: 1 } : undefined}
        viewport={viewportOnce}
        transition={{ duration: duration.reveal + 0.2, ease: ease.expo }}
        className={clsx(
          // Always visible (no JS-gated fade): the skeleton background shows until the image paints.
          'h-full w-full object-cover transition-transform duration-[1200ms] ease-out-soft',
          hoverZoom && 'group-hover:scale-[1.04]',
          imgClassName,
        )}
      />
    </motion.div>
  )
}
