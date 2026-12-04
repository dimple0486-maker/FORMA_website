import { AnimatePresence, motion } from 'framer-motion'
import { useLenis } from 'lenis/react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ease } from '../../design-system/motion'
import { imageUrl } from '../../lib/image'
import type { ImageAsset } from '../../lib/types'

interface LightboxProps {
  images: ImageAsset[]
  index: number | null
  onChange: (index: number | null) => void
  title?: string
}

/** Full-screen image viewer with keyboard, swipe and focus management. */
export function Lightbox(props: LightboxProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? <LightboxPortal {...props} /> : null
}

function LightboxPortal({ images, index, onChange, title }: LightboxProps) {
  const lenis = useLenis()
  const closeRef = useRef<HTMLButtonElement>(null)
  const touchX = useRef<number | null>(null)
  const open = index !== null
  const count = images.length

  const go = useCallback(
    (dir: 1 | -1) => {
      if (index === null) return
      onChange((index + dir + count) % count)
    },
    [index, count, onChange],
  )

  useEffect(() => {
    if (!open) return
    const trigger = document.activeElement as HTMLElement | null
    lenis?.stop()
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChange(null)
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      lenis?.start()
      trigger?.focus()
    }
  }, [open, go, onChange, lenis])

  const current = index !== null ? images[index] : null

  return createPortal(
    <AnimatePresence>
      {open && current && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title ? `${title} — image viewer` : 'Image viewer'}
          className="fixed inset-0 z-[80] flex flex-col bg-charcoal/97 text-ivory"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return
            const dx = e.changedTouches[0].clientX - touchX.current
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
            touchX.current = null
          }}
        >
          <div className="container-forma flex h-[72px] shrink-0 items-center justify-between">
            <span className="type-label text-taupe">
              {String(index! + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            <button ref={closeRef} type="button" onClick={() => onChange(null)} aria-label="Close image viewer" className="-mr-2 p-2">
              <X strokeWidth={1} className="size-7" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 md:px-20">
            <AnimatePresence mode="wait" initial={false}>
              <motion.img
                key={current.url}
                src={imageUrl(current.url, 2400)}
                alt={current.alt}
                className="max-h-full max-w-full object-contain"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: ease.out }}
              />
            </AnimatePresence>
            {count > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Previous image" className="absolute left-2 top-1/2 hidden -translate-y-1/2 p-3 opacity-70 hover:opacity-100 md:block">
                  <ChevronLeft strokeWidth={1} className="size-9" />
                </button>
                <button type="button" onClick={() => go(1)} aria-label="Next image" className="absolute right-2 top-1/2 hidden -translate-y-1/2 p-3 opacity-70 hover:opacity-100 md:block">
                  <ChevronRight strokeWidth={1} className="size-9" />
                </button>
              </>
            )}
          </div>

          <p className="container-forma shrink-0 py-6 text-sm text-stone">{current.caption ?? current.alt}</p>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
