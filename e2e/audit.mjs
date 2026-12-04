/**
 * Quality audit: accessibility (axe-core, WCAG 2.1 AA), structure, dead links and
 * nameless/inert controls across every public and admin page.
 *
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… node e2e/audit.mjs [baseUrl]
 */
import AxeBuilder from '@axe-core/playwright'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const publicPages = ['/', '/about', '/portfolio', '/portfolio/casa-alba', '/services', '/process', '/contact', '/does-not-exist']
const adminPages = ['/admin', '/admin/enquiries', '/admin/projects', '/admin/projects/1', '/admin/projects/new', '/admin/services', '/admin/testimonials', '/admin/analytics', '/admin/settings']
const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const issues = []
const internalLinks = new Set()
const add = (where, msg) => issues.push(`${where}: ${msg}`)

async function settle(page) {
  await page.waitForLoadState('networkidle')
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < h; y += 500) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y)
    await page.waitForTimeout(80)
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(1600)
}

async function audit(page, where, { admin = false } = {}) {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .disableRules(['region']) // decorative full-bleed sections intentionally sit outside landmarks
    .analyze()
  for (const v of axe.violations) {
    const targets = v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')
    add(where, `[axe ${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}×) → ${targets}`)
  }

  const s = await page.evaluate(() => {
    const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)
    const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim() || (el.querySelector('img[alt]')?.getAttribute('alt') ?? '')
    return {
      h1: [...document.querySelectorAll('h1')].filter(visible).length,
      noAlt: [...document.querySelectorAll('img:not([alt])')].map((i) => i.src.slice(0, 80)),
      namelessButtons: [...document.querySelectorAll('button')].filter((b) => visible(b) && !name(b)).map((b) => b.outerHTML.slice(0, 80)),
      namelessLinks: [...document.querySelectorAll('a')].filter((a) => visible(a) && !name(a)).map((a) => a.outerHTML.slice(0, 80)),
      deadLinks: [...document.querySelectorAll('a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').map((a) => a.outerHTML.slice(0, 80)),
      dupIds: (() => {
        const seen = {}
        document.querySelectorAll('[id]').forEach((e) => (seen[e.id] = (seen[e.id] ?? 0) + 1))
        return Object.entries(seen).filter(([, n]) => n > 1).map(([id]) => id)
      })(),
      hrefs: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
      title: document.title,
      lang: document.documentElement.lang,
    }
  })
  if (s.h1 !== 1) add(where, `expected exactly one <h1>, found ${s.h1}`)
  s.noAlt.forEach((x) => add(where, `img without alt: ${x}`))
  s.namelessButtons.forEach((x) => add(where, `button without accessible name: ${x}`))
  s.namelessLinks.forEach((x) => add(where, `link without accessible name: ${x}`))
  s.deadLinks.forEach((x) => add(where, `dead link (no href / #): ${x}`))
  s.dupIds.forEach((x) => add(where, `duplicate id: ${x}`))
  if (!s.title) add(where, 'missing <title>')
  if (!admin && !s.lang) add(where, 'missing <html lang>')
  for (const h of s.hrefs) if (h && h.startsWith('/') && !h.startsWith('//')) internalLinks.add(h.split('#')[0])
}

const browser = await chromium.launch()
const block = (ctx) => ctx.route('**/api/analytics/events', (r) => r.fulfill({ status: 204 }))

for (const [vp, size] of Object.entries(viewports)) {
  const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce' })
  await block(ctx)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => add(`${vp}`, `pageerror ${e.message}`))
  for (const p of publicPages) {
    await page.goto(base + p)
    await settle(page)
    await audit(page, `${vp} ${p}`)
  }
  // Admin
  if (process.env.ADMIN_EMAIL) {
    await page.goto(base + '/admin/login')
    await settle(page)
    await audit(page, `${vp} /admin/login`, { admin: true })
    await page.fill('#login-email', process.env.ADMIN_EMAIL)
    await page.fill('#login-password', process.env.ADMIN_PASSWORD)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL('**/admin')
    const enquiry = await page.request.get(base + '/api/admin/enquiries')
    const firstId = (await enquiry.json()).data?.[0]?.id
    for (const p of [...adminPages, ...(firstId ? [`/admin/enquiries/${firstId}`] : [])]) {
      await page.goto(base + p)
      await settle(page)
      await audit(page, `${vp} ${p}`, { admin: true })
    }
    await page.getByRole('button', { name: 'Sign out' }).first().click({ trial: false }).catch(() => undefined)
  }
  await ctx.close()
}

// Internal link check: every internal href must resolve (no 404 page, no API error).
const ctx = await browser.newContext()
await block(ctx)
const page = await ctx.newPage()
for (const href of [...internalLinks].filter((h) => !h.startsWith('/admin') && !h.startsWith('/api'))) {
  await page.goto(base + href, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const notFound = await page.getByText('doesn’t exist').count()
  if (notFound && !href.includes('does-not-exist')) add('links', `internal link leads to 404: ${href}`)
}
for (const href of [...internalLinks].filter((h) => h.startsWith('/api'))) {
  const r = await page.request.get(base + href)
  if (r.status() >= 400 && r.status() !== 401) add('links', `API link ${href} → ${r.status()}`)
}
await browser.close()

console.log(`Checked ${publicPages.length} public + ${adminPages.length + 1} admin pages × ${Object.keys(viewports).length} viewports; ${internalLinks.size} distinct internal links.`)
if (issues.length) {
  console.log(`\n${issues.length} issue(s):`)
  console.log([...new Set(issues)].join('\n'))
  process.exit(1)
}
console.log('No issues found.')
