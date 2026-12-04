import { motion } from 'framer-motion'
import { useLenis } from 'lenis/react'
import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { nav, studio } from '../../content/site'
import { ButtonLink } from '../../design-system/Button'
import { ease } from '../../design-system/motion'
import { usePublicConfig } from '../../lib/queries'
import { whatsappLink } from '../../lib/whatsapp'

export function MobileMenu({ onClose }: { onClose: () => void }) {
  const lenis = useLenis()
  const panel = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const first = useRef(pathname)
  const { data: config } = usePublicConfig()
  const wa = whatsappLink(config?.whatsappNumber, 'Hello FORMA, I would like to discuss a project.')

  // Close on route change
  useEffect(() => {
    if (pathname !== first.current) onClose()
  }, [pathname, onClose])

  // Lock scroll, close on Escape, keep focus inside
  useEffect(() => {
    lenis?.stop()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLElement>('button, a')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && panel.current) {
        const els = panel.current.querySelectorAll<HTMLElement>('a, button')
        const firstEl = els[0]
        const lastEl = els[els.length - 1]
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault()
          lastEl.focus()
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault()
          firstEl.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      lenis?.start()
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [lenis, onClose])

  return (
    <motion.div
      id="mobile-menu"
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      className="fixed inset-0 z-[60] flex flex-col bg-charcoal text-ivory"
      initial={{ clipPath: 'inset(0 0 100% 0)' }}
      animate={{ clipPath: 'inset(0 0 0% 0)' }}
      exit={{ clipPath: 'inset(0 0 100% 0)' }}
      transition={{ duration: 0.8, ease: ease.inOut }}
    >
      <div className="container-forma flex h-[72px] items-center justify-between">
        <Link to="/" onClick={onClose} className="font-display text-[1.6rem] tracking-[0.24em]">
          FORMA
        </Link>
        <button type="button" onClick={onClose} aria-label="Close menu" className="-mr-2 p-2">
          <X strokeWidth={1} className="size-7" />
        </button>
      </div>

      <nav aria-label="Mobile" className="container-forma mt-10 flex flex-col gap-1">
        {nav.map((item, i) => (
          <motion.div
            key={item.to}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, ease: ease.out, delay: 0.25 + i * 0.06 }}
          >
            <Link to={item.to} onClick={onClose} className="group flex items-baseline gap-4 py-1">
              <span className="type-index text-taupe">{String(i + 1).padStart(2, '0')}</span>
              <span className="font-display text-[3.25rem] font-light leading-[1.05] transition-[font-style] group-hover:italic">
                {item.label}
              </span>
            </Link>
          </motion.div>
        ))}
      </nav>

      <motion.div
        className="container-forma mt-auto flex flex-col gap-6 pb-10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.6 }}
      >
        <ButtonLink to="/contact" variant="primary" tone="light" onClick={onClose} className="self-start">
          Start your project
        </ButtonLink>
        <p className="type-label text-taupe">
          {config?.email ?? 'hello@formastudio.in'}
          {wa && (
            <>
              {'  ·  '}
              <a href={wa} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                WhatsApp
              </a>
            </>
          )}
        </p>
        <p className="type-label text-taupe/70">{studio.address.join(', ')}</p>
      </motion.div>
    </motion.div>
  )
}
