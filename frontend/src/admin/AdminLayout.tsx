import { clsx } from 'clsx'
import { BarChart3, Briefcase, ExternalLink, Inbox, LayoutDashboard, LogOut, Menu, MessageSquareQuote, Settings, Sparkles, X } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useLogout, useMe, useOverview } from './api'
import { ROLE_LABEL } from './labels'
import { Loading, ToastProvider } from './ui'

const NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/enquiries', label: 'Enquiries', icon: Inbox },
  { to: '/admin/projects', label: 'Portfolio', icon: Briefcase },
  { to: '/admin/services', label: 'Services', icon: Sparkles },
  { to: '/admin/testimonials', label: 'Testimonials', icon: MessageSquareQuote },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

/** Protected admin shell. Unauthenticated visitors are sent to the login page. */
export default function AdminLayout() {
  const me = useMe()
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useLogout()
  const [open, setOpen] = useState(false)
  const overview = useOverview(Boolean(me.data))
  const newCount = me.data ? overview.data?.enquiries.byStatus.new ?? 0 : 0

  useEffect(() => setOpen(false), [location.pathname])

  if (me.isLoading) return <div className="flex min-h-screen items-center justify-center bg-ivory"><Loading label="Checking your session…" /></div>
  if (!me.data) return <Navigate to={`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />

  const user = me.data
  const sidebar = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <Link to="/admin" className="px-6 py-7 font-display text-2xl tracking-[0.24em] text-ivory">
        FORMA
        <span className="mt-1 block font-sans text-[0.6rem] tracking-[0.2em] text-taupe">STUDIO DASHBOARD</span>
      </Link>
      <ul className="flex flex-col gap-0.5 px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                clsx('flex items-center gap-3 px-3 py-2.5 text-sm transition-colors', isActive ? 'bg-ivory/10 text-ivory' : 'text-stone/80 hover:bg-ivory/5 hover:text-ivory')
              }
            >
              <Icon strokeWidth={1.25} className="size-4" />
              {label}
              {label === 'Enquiries' && newCount > 0 && (
                <span className="ml-auto rounded-full bg-ivory px-2 py-0.5 text-[0.65rem] font-semibold text-charcoal" aria-label={`${newCount} new`}>
                  {newCount}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="mt-auto border-t border-ivory/10 px-6 py-5 text-sm">
        <p className="text-ivory">{user.name}</p>
        <p className="text-xs text-taupe">{ROLE_LABEL[user.role]}</p>
        <div className="mt-4 flex flex-col gap-2 text-xs">
          <a href="/" target="_blank" rel="noopener" className="inline-flex items-center gap-2 text-stone/80 hover:text-ivory">
            <ExternalLink className="size-3.5" strokeWidth={1.25} /> View website
          </a>
          <button
            type="button"
            className="inline-flex items-center gap-2 text-left text-stone/80 hover:text-ivory"
            onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/admin/login', { replace: true }) })}
          >
            <LogOut className="size-3.5" strokeWidth={1.25} /> Sign out
          </button>
        </div>
      </div>
    </nav>
  )

  return (
    <ToastProvider>
      <title>Dashboard · FORMA</title>
      <meta name="robots" content="noindex, nofollow" />
      <div className="min-h-screen bg-ivory text-charcoal lg:grid lg:grid-cols-[248px_1fr]">
        <div className="hidden bg-charcoal lg:block">
          <aside className="sticky top-0 h-screen">{sidebar}</aside>
        </div>

        <div className="flex items-center justify-between bg-charcoal px-4 py-3 text-ivory lg:hidden">
          <span className="font-display text-xl tracking-[0.24em]">FORMA</span>
          <button type="button" aria-label="Open navigation" onClick={() => setOpen(true)} className="p-1">
            <Menu strokeWidth={1.25} />
          </button>
        </div>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
            <div className="absolute inset-0 bg-charcoal/50" onClick={() => setOpen(false)} />
            <div className="relative h-full w-72 bg-charcoal">
              <button type="button" aria-label="Close navigation" onClick={() => setOpen(false)} className="absolute right-3 top-6 p-1 text-ivory">
                <X strokeWidth={1.25} />
              </button>
              {sidebar}
            </div>
          </div>
        )}

        <main className="min-w-0 px-4 py-8 md:px-8 lg:px-12 lg:py-10">
          <Suspense fallback={<Loading />}>
            <Outlet context={user} />
          </Suspense>
        </main>
      </div>
    </ToastProvider>
  )
}
