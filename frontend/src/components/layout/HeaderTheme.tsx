import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

/** Routes that open with a full-bleed photographic hero. */
const overlayRoute = (pathname: string) => pathname === '/' || /^\/portfolio\/[^/]+\/?$/.test(pathname)

/** `overlay` = transparent ivory header over a dark hero image; `solid` = charcoal on ivory. */
export type HeaderMode = 'overlay' | 'solid'

const Ctx = createContext<{ mode: HeaderMode; setMode: (m: HeaderMode) => void } | null>(null)

export function HeaderThemeProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [mode, setMode] = useState<HeaderMode>(() => (overlayRoute(pathname) ? 'overlay' : 'solid'))
  return <Ctx.Provider value={{ mode, setMode }}>{children}</Ctx.Provider>
}

export function useHeaderMode() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useHeaderMode must be used inside HeaderThemeProvider')
  return ctx.mode
}

/** Pages with a full-bleed photographic hero call this to get the overlay header. */
export function useOverlayHeader(enabled = true) {
  const ctx = useContext(Ctx)
  useEffect(() => {
    if (!ctx) return
    ctx.setMode(enabled ? 'overlay' : 'solid')
    return () => ctx.setMode('solid')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled])
}
