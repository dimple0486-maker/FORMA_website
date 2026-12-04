/**
 * First-party, cookie-less analytics. Events go to our own API
 * (POST /api/analytics/events) — no third-party trackers, no personal data.
 * A random per-tab session id (sessionStorage) lets us count visits.
 */
type EventType = 'page_view' | 'project_view' | 'cta_click' | 'enquiry_started' | 'whatsapp_click' | 'filter_used'

function sessionId() {
  try {
    let id = sessionStorage.getItem('forma_sid')
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, '')
      sessionStorage.setItem('forma_sid', id)
    }
    return id
  } catch {
    return undefined
  }
}

let last: { key: string; at: number } | null = null

export function track(type: EventType, data: { path?: string; entityType?: string; entityId?: string; label?: string } = {}) {
  // Respect Do-Not-Track and never count automated browsers (tests, crawlers).
  if (typeof window === 'undefined' || navigator.doNotTrack === '1' || navigator.webdriver) return
  // De-duplicate identical events fired within a second (e.g. effects re-running).
  const key = `${type}|${data.path ?? window.location.pathname}|${data.entityId ?? ''}|${data.label ?? ''}`
  const now = Date.now()
  if (last && last.key === key && now - last.at < 1000) return
  last = { key, at: now }
  const body = JSON.stringify({
    type,
    path: data.path ?? window.location.pathname,
    entityType: data.entityType,
    entityId: data.entityId,
    label: data.label,
    sessionId: sessionId(),
    referrer: type === 'page_view' && document.referrer ? document.referrer : undefined,
  })
  try {
    const ok = navigator.sendBeacon?.('/api/analytics/events', new Blob([body], { type: 'application/json' }))
    if (!ok) void fetch('/api/analytics/events', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => undefined)
  } catch {
    /* analytics must never break the site */
  }
}
