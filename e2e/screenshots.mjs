/**
 * Visual QA: captures full-page screenshots of every public page at desktop,
 * tablet and mobile widths, and reports console errors / failed requests.
 *
 *   node e2e/screenshots.mjs [baseUrl] [outDir]
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5173'
const out = process.argv[3] ?? 'e2e/screenshots'
mkdirSync(out, { recursive: true })

const pages = (process.env.PAGES ?? '/,/about,/portfolio,/portfolio/casa-alba,/services,/process,/contact,/does-not-exist').split(',')
const viewports = (process.env.VIEWPORTS ?? 'desktop,tablet,mobile').split(',')
const sizes = { desktop: { width: 1440, height: 900 }, tablet: { width: 834, height: 1112 }, mobile: { width: 390, height: 844 } }

const browser = await chromium.launch()
// Test traffic must never reach the studio's analytics.
const blockAnalytics = (ctx) => ctx.route('**/api/analytics/events', (r) => r.fulfill({ status: 204 }))
const problems = []

for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: sizes[vp], deviceScaleFactor: 1, reducedMotion: 'no-preference' }).then(async (c) => (await blockAnalytics(c), c))
  for (const path of pages) {
    const page = await ctx.newPage()
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${vp} ${path}] console.${m.type()}: ${m.text()}`)
    })
    page.on('pageerror', (e) => problems.push(`[${vp} ${path}] pageerror: ${e.message}`))
    page.on('requestfailed', (r) => problems.push(`[${vp} ${path}] requestfailed: ${r.url()} ${r.failure()?.errorText}`))
    page.on('response', (r) => {
      if (r.status() >= 400 && !path.includes('does-not-exist')) problems.push(`[${vp} ${path}] HTTP ${r.status()}: ${r.url()}`)
    })

    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    // Scroll through the page so scroll-triggered reveals and lazy images run.
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < height; y += Math.round(sizes[vp].height * 0.6)) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y)
      await page.waitForTimeout(220)
    }
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(1500)
    const name = `${vp}${path === '/' ? '_home' : path.replace(/\//g, '_')}.png`
    await page.screenshot({ path: `${out}/${name}`, fullPage: true })
    console.log('captured', name)
    await page.close()
  }
  await ctx.close()
}

await browser.close()
console.log(problems.length ? `\n${problems.length} problem(s):\n` + [...new Set(problems)].join('\n') : '\nNo console errors or failed requests.')
