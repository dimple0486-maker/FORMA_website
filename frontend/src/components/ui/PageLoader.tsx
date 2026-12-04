import { motion } from 'framer-motion'

export function PageLoader() {
  return (
    <div className="flex min-h-[100svh] items-center justify-center" role="status" aria-live="polite">
      <motion.span
        className="font-display text-2xl tracking-[0.3em] text-charcoal"
        initial={{ opacity: 0.2 }}
        animate={{ opacity: [0.2, 1, 0.2] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        FORMA
      </motion.span>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
