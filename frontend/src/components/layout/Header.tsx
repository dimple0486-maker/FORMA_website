import { clsx } from 'clsx'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { nav } from '../../content/site'
import { ButtonLink } from '../../design-system/Button'
import { ease } from '../../design-system/motion'
import { useHeaderMode } from './HeaderTheme'
import { MobileMenu } from './MobileMenu'

export function Header() {
  const mode = useHeaderMode()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)

  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0
    setScrolled(y > 40)
    setHidden(y > 240 && y > prev && !open)
  })

  const light = mode === 'overlay' && !scrolled
  const tone = light ? 'light' : 'dark'

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-charcoal focus:px-4 focus:py-2 focus:text-ivory">
        Skip to content
      </a>
      <motion.header
        initial={false}
        animate={{ y: hidden ? '-100%' : 0 }}
        transition={{ duration: 0.7, ease: ease.out }}
        className={clsx(
          'anim-fade fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,color] duration-500',
          light ? 'border-b border-transparent text-ivory' : 'border-b border-stone/70 bg-ivory/90 text-charcoal backdrop-blur-md',
        )}
      >
        <div className="container-forma flex h-[72px] items-center justify-between lg:h-[88px]">
          <Link to="/" aria-label="FORMA — home" className="font-display text-[1.6rem] font-normal tracking-[0.24em] leading-none">
            FORMA
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-10 lg:flex">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  clsx('group relative py-2 type-label !tracking-[0.12em]', isActive ? 'opacity-100' : 'opacity-80 hover:opacity-100')
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    <span
                      className={clsx(
                        'absolute inset-x-0 -bottom-0.5 h-px origin-left bg-current transition-transform duration-500 ease-out-soft',
                        isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                      )}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <div className="hidden lg:block">
              <ButtonLink to="/contact" variant="outline" tone={tone} className="!px-6 !py-3.5">
                Start a project
              </ButtonLink>
            </div>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="-mr-2 p-2 lg:hidden"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              <Menu strokeWidth={1} className="size-7" />
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>{open && <MobileMenu onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  )
}
