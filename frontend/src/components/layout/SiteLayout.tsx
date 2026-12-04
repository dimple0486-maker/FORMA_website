import { AnimatePresence, motion } from 'framer-motion'
import { ReactLenis, useLenis } from 'lenis/react'
import { useEffect } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { ease } from '../../design-system/motion'
import { track } from '../../lib/analytics'
import { Footer } from './Footer'
import { Header } from './Header'
import { HeaderThemeProvider } from './HeaderTheme'
import { WhatsAppButton } from './WhatsAppButton'

function ScrollReset() {
  const { pathname } = useLocation()
  const lenis = useLenis()
  useEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    else window.scrollTo(0, 0)
  }, [pathname, lenis])
  useEffect(() => {
    track('page_view', { path: pathname })
  }, [pathname])
  return null
}

/** Public site chrome: smooth scroll, header, page transitions, footer. */
export function SiteLayout() {
  const location = useLocation()
  const outlet = useOutlet()

  return (
    <ReactLenis root options={{ lerp: 0.09, smoothWheel: true }}>
      <HeaderThemeProvider>
        <ScrollReset />
        <Header />
        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            id="main"
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.6, ease: ease.out, delay: 0.1 } }}
            exit={{ opacity: 0, transition: { duration: 0.35, ease: ease.inOut } }}
          >
            {/* No Suspense boundary here: the prerenderer then emits complete HTML with no inline
                swap scripts (strict CSP), and router navigations are transitions, so the current
                page stays on screen while a lazy page (Contact) loads. */}
            {outlet}
          </motion.main>
        </AnimatePresence>
        <Footer />
        <WhatsAppButton />
      </HeaderThemeProvider>
    </ReactLenis>
  )
}
