/**
 * Lighthouse audit (performance, accessibility, best practices, SEO) against a
 * production build. Uses Playwright's Chromium.
 *
 *   node e2e/lighthouse.mjs http://localhost:4100 [mobile|desktop]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import lighthouse from 'lighthouse'
import * as chromeLauncher from 'chrome-launcher'

const base = process.argv[2] ?? 'http://localhost:4100'
const formFactor = process.argv[3] ?? 'mobile'
const pages = (process.env.PAGES ?? '/,/portfolio,/portfolio/casa-alba,/contact').split(',')
mkdirSync('e2e/lighthouse', { recursive: true })

const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new', '--no-sandbox'] })
const config = {
  extends: 'lighthouse:default',
  settings: {
    formFactor,
    screenEmulation: formFactor === 'desktop' ? { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false } : undefined,
    throttlingMethod: 'simulate',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    // Test traffic must not be recorded as visits.
    blockedUrlPatterns: ['*/api/analytics/events'],
  },
}

const rows = []
// Warm-up: the first trace in a fresh Chrome is unreliable; also primes the server's image cache.
await lighthouse(base + pages[0], { port: chrome.port, output: 'json', logLevel: 'error' }, config)
for (const p of pages) {
  const res = await lighthouse(base + p, { port: chrome.port, output: 'html', logLevel: 'error' }, config)
  const c = res.lhr.categories
  const a = res.lhr.audits
  const name = `${formFactor}${p === '/' ? '_home' : p.replace(/\//g, '_')}`
  writeFileSync(`e2e/lighthouse/${name}.html`, res.report)
  rows.push({
    page: p,
    performance: Math.round(c.performance.score * 100),
    accessibility: Math.round(c.accessibility.score * 100),
    'best-practices': Math.round(c['best-practices'].score * 100),
    seo: Math.round(c.seo.score * 100),
    LCP: a['largest-contentful-paint'].displayValue,
    CLS: a['cumulative-layout-shift'].displayValue,
    TBT: a['total-blocking-time'].displayValue,
  })
  const failing = Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== 'informative' && x.scoreDisplayMode !== 'manual' && x.scoreDisplayMode !== 'notApplicable')
  if (failing.length) console.log(`\n${p} — audits below 90:\n` + failing.map((f) => `  · ${f.id} (${Math.round(f.score * 100)}) ${f.displayValue ?? ''}`).join('\n'))
}
await chrome.kill()
console.log(`\nLighthouse (${formFactor})`)
console.table(rows)
