/**
 * Field-style Core Web Vitals in a real Chromium, with optional CPU + network
 * throttling (closer to reality than Lighthouse's simulated model on a busy
 * dev machine). Cold cache per page.
 *
 *   node e2e/vitals.mjs http://localhost:4100 [mobile|desktop]
 */
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:4100'
const profile = process.argv[3] ?? 'mobile'
const pages = (process.env.PAGES ?? '/,/about,/portfolio,/portfolio/casa-alba,/services,/process,/contact').split(',')
const P = {
  mobile: { viewport: { width: 390, height: 844 }, cpu: 4, net: { downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8, latency: 150 } },
  desktop: { viewport: { width: 1440, height: 900 }, cpu: 1, net: { downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8, latency: 40 } },
}[profile]

const browser = await chromium.launch()
const rows = []
for (const path of pages) {
  const ctx = await browser.newContext({ viewport: P.viewport })
  await ctx.route('**/api/analytics/events', (r) => r.fulfill({ status: 204 }))
  await ctx.addInitScript(() => {
    window.__v = { lcp: 0, cls: 0, fcp: 0 }
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__v.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__v.cls += e.value })).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') window.__v.fcp = e.startTime })).observe({ type: 'paint', buffered: true })
  })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, ...P.net })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: P.cpu })
  const t0 = Date.now()
  await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForLoadState('networkidle', { timeout: 90_000 }).catch(() => undefined)
  await page.waitForTimeout(1500)
  const v = await page.evaluate(() => ({ ...window.__v, fcp: window.__v.fcp || (performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) }))
  const bytes = await page.evaluate(() => performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.transferSize || 0))
  rows.push({ page: path, 'FCP ms': Math.round(v.fcp), 'LCP ms': Math.round(v.lcp), CLS: +v.cls.toFixed(3), 'load+idle s': ((Date.now() - t0) / 1000).toFixed(1), 'KB transferred': Math.round(bytes / 1024) })
  await ctx.close()
}
await browser.close()
console.log(`Core Web Vitals — ${profile} (${P.cpu}× CPU, ${Math.round((P.net.downloadThroughput * 8) / 1024)} kbps, ${P.net.latency} ms RTT), cold cache`)
console.table(rows)
console.log('Good thresholds: LCP ≤ 2500 ms, CLS ≤ 0.1')
