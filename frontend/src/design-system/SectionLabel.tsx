import { clsx } from 'clsx'
import { motion } from 'framer-motion'
import { ease, viewportOnce } from './motion'

interface Props {
  index: string
  title: string
  tone?: 'dark' | 'light'
  className?: string
}

/** Editorial section marker — "01 —— The Studio". */
export function SectionLabel({ index, title, tone = 'dark', className }: Props) {
  return (
    <div className={clsx('flex items-center gap-4', className)}>
      <span className={clsx('type-index', tone === 'dark' ? 'text-olive' : 'text-ivory/80')}>{index}</span>
      <motion.span
        aria-hidden
        className={clsx('h-px w-10 origin-left', tone === 'dark' ? 'bg-taupe' : 'bg-taupe/70')}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={viewportOnce}
        transition={{ duration: 1.1, ease: ease.out, delay: 0.15 }}
      />
      <span className={clsx('type-label', tone === 'dark' ? 'text-charcoal' : 'text-ivory')}>{title}</span>
    </div>
  )
}
