import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion'
import { useState, type ReactNode } from 'react'

/**
 * Wraps a project image so a small "View" disc follows the pointer on hover.
 * Desktop pointers only; the native cursor stays visible for usability.
 */
export function ViewCursor({ children, label = 'View' }: { children: ReactNode; label?: string }) {
  const [hover, setHover] = useState(false)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 350, damping: 35 })
  const sy = useSpring(y, { stiffness: 350, damping: 35 })

  return (
    <div
      className="relative"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        x.set(e.clientX - r.left)
        y.set(e.clientY - r.top)
      }}
    >
      {children}
      <AnimatePresence>
        {hover && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 z-10 flex size-24 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/90 type-label text-charcoal backdrop-blur-sm"
            style={{ x: sx, y: sy }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}
