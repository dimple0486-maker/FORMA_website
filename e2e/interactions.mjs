/**
 * Functional smoke test of the public site's interactions.
 *
 *   node e2e/interactions.mjs [baseUrl]
 *   EXPECT_SUBMIT=success node e2e/interactions.mjs   # when the Node API + DB are running
 *   EXPECT_SUBMIT=unavailable (default)               # Phase-2 seed preview: API refuses writes
 */
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const expectSubmit = process.env.EXPECT_SUBMIT ?? 'unavailable'
const results = []
const errors = []

async function step(name, fn) {
  try {
    await fn()
    results.push(`PASS  ${name}`)
  } catch (e) {
    results.push(`FAIL  ${name}\n      ${String(e.message ?? e).split('\n')[0]}`)
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const browser = await chromium.launch()
// Test traffic must never reach the studio's analytics.
const blockAnalytics = (ctx) => ctx.route('**/api/analytics/events', (r) => r.fulfill({ status: 204 }))

// ── Desktop ────────────────────────────────────────────────────────────────
const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } }).then(async (c) => (await blockAnalytics(c), c))
const page = await desktop.newPage()
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && !/\b(503|404)\b/.test(m.text()) && errors.push(`console: ${m.text()}`))

await step('Home loads with hero heading', async () => {
  await page.goto(base + '/', { waitUntil: 'networkidle' })
  await page.getByRole('heading', { level: 1, name: /Spaces That Feel Like You/i }).waitFor()
})

await step('Hero CTA "Explore our work" opens portfolio', async () => {
  await page.getByRole('link', { name: 'Explore our work' }).first().click()
  await page.waitForURL('**/portfolio')
  await page.getByRole('heading', { level: 1, name: /curated archive/i }).waitFor()
})

await step('Portfolio filter "Villas" shows only villa projects', async () => {
  await page.getByRole('tab', { name: /^Villas/ }).click()
  await page.waitForURL('**/portfolio?category=villas')
  await page.waitForTimeout(900)
  const titles = await page.locator('main article :is(h2, h3)').allInnerTexts()
  assert(titles.length >= 1, 'no projects rendered')
  assert(titles.every((t) => /Casa Alba/.test(t)), `unexpected titles: ${titles.join(', ')}`)
})

await step('"All work" restores every project', async () => {
  await page.getByRole('tab', { name: /^All work/ }).click()
  await page.waitForTimeout(900)
  const n = await page.locator('main article').count()
  assert(n >= 10, `expected >=10 projects, got ${n}`)
})

await step('Project card opens detail page', async () => {
  await page.locator('main article a').first().click()
  await page.waitForURL('**/portfolio/casa-alba')
  await page.getByRole('heading', { level: 1, name: 'Casa Alba' }).waitFor()
  await page.getByText('Concept study').first().waitFor()
})

await step('Gallery opens full-screen lightbox; arrows + Escape work', async () => {
  await page.getByRole('button', { name: /View all \d+ images full screen/ }).click()
  const dialog = page.getByRole('dialog', { name: /image viewer/i })
  await dialog.waitFor()
  const counter = dialog.locator('text=/\\d{2} \\/ \\d{2}/')
  const before = await counter.innerText()
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(300)
  const after = await counter.innerText()
  assert(before !== after, `counter did not advance (${before})`)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
})

await step('"Start a similar project" pre-fills the enquiry context', async () => {
  await page.getByRole('link', { name: 'Start a similar project' }).click()
  await page.waitForURL('**/contact?project=casa-alba')
  await page.getByText(/Inspired by “casa alba”/i).waitFor()
})

await step('Header nav reaches every page', async () => {
  for (const [label, path, h1] of [
    ['Studio', '/about', /Quiet rooms/],
    ['Services', '/services', /Ten disciplines/],
    ['Process', '/process', /Seven stages/],
    ['Contact', '/contact', /Tell us about/],
    ['Portfolio', '/portfolio', /curated archive/],
  ]) {
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: label }).click()
    await page.waitForURL(`**${path}`)
    await page.getByRole('heading', { level: 1, name: h1 }).waitFor()
  }
})

await step('Service "Enquire" CTA pre-selects the service', async () => {
  await page.goto(base + '/services#kitchen-design', { waitUntil: 'networkidle' })
  await page.locator('#kitchen-design').getByRole('link', { name: /Enquire about this service/ }).click()
  await page.waitForURL('**/contact?service=kitchen-design')
  await page.locator('form').getByText('Kitchen Design', { exact: true }).waitFor()
})

await step('Enquiry form blocks empty submission and shows field errors', async () => {
  await page.goto(base + '/contact', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await page.waitForTimeout(400)
  const alerts = await page.locator('form [role="alert"]').count()
  assert(alerts >= 9, `expected >=9 field errors, got ${alerts}`)
  const focused = await page.evaluate(() => document.activeElement?.id)
  assert(focused === 'field-fullName', `focus should move to first invalid field, got ${focused}`)
})

await step('Invalid email and phone are rejected', async () => {
  await page.fill('#field-email', 'not-an-email')
  await page.locator('#field-email').blur()
  await page.fill('#field-phone', '12')
  await page.locator('#field-phone').blur()
  await page.getByText('Please enter a valid email address.').waitFor()
  await page.getByText(/valid phone number/).waitFor()
})

let reference = null
await step(`Valid enquiry submission → ${expectSubmit}`, async () => {
  await page.fill('#field-fullName', 'Test Client')
  await page.fill('#field-email', 'test.client@example.com')
  await page.fill('#field-phone', '+91 98765 43210')
  await page.fill('#field-projectLocation', 'Whitefield, Bengaluru')
  await page.fill('#field-propertySizeSqft', '1850')
  await page.selectOption('#field-propertyType', 'Apartment')
  await page.locator('label', { hasText: 'Japandi' }).click()
  await page.locator('label', { hasText: '₹20–40 Lakhs' }).click()
  await page.locator('label', { hasText: 'Within 1–3 months' }).click()
  await page.fill('#field-description', 'Automated test enquiry — 3BHK renovation, warm minimal palette.')
  await page.check('#field-consent')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  if (expectSubmit === 'success') {
    const ref = page.getByTestId('enquiry-reference')
    await ref.waitFor({ timeout: 15000 })
    reference = await ref.innerText()
    assert(/^FRM-\d{4}-\d{5}$/.test(reference), `unexpected reference format: ${reference}`)
  } else {
    await page.getByText(/not running yet|could not reach/i).waitFor({ timeout: 10000 })
    assert((await page.getByTestId('enquiry-reference').count()) === 0, 'confirmation must not appear without a backend')
  }
})

if (expectSubmit === 'success' && process.env.EXPECT_RECS === '1') {
  await step('Confirmation shows personalised project recommendations', async () => {
    await page.getByRole('heading', { name: 'Projects you may like' }).waitFor({ timeout: 10000 })
    const n = await page.locator('section[aria-labelledby="recs-heading"] li').count()
    assert(n >= 1 && n <= 3, `expected 1–3 recommendations, got ${n}`)
    await page.getByText(/we’d explore/).waitFor()
  })
}

await step('Unknown project slug shows 404 page', async () => {
  await page.goto(base + '/portfolio/does-not-exist', { waitUntil: 'networkidle' })
  await page.getByRole('heading', { level: 1, name: /doesn’t exist/ }).waitFor()
})

// ── Mobile ─────────────────────────────────────────────────────────────────
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }).then(async (c) => (await blockAnalytics(c), c))
const m = await mobile.newPage()
m.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`))

await step('Mobile: no horizontal overflow on any page', async () => {
  for (const p of ['/', '/about', '/portfolio', '/portfolio/casa-alba', '/services', '/process', '/contact']) {
    await m.goto(base + p, { waitUntil: 'networkidle' })
    const over = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert(over <= 1, `${p} overflows horizontally by ${over}px`)
  }
})

await step('Mobile: menu opens, navigates and closes', async () => {
  await m.goto(base + '/', { waitUntil: 'networkidle' })
  await m.getByRole('button', { name: 'Open menu' }).click()
  const dialog = m.getByRole('dialog', { name: 'Site menu' })
  await dialog.waitFor()
  await dialog.getByRole('link', { name: /Services/ }).click()
  await m.waitForURL('**/services')
  await dialog.waitFor({ state: 'detached' })
})

await step('Mobile: menu closes with the close button', async () => {
  await m.getByRole('button', { name: 'Open menu' }).click()
  await m.getByRole('button', { name: 'Close menu' }).click()
  await m.getByRole('dialog', { name: 'Site menu' }).waitFor({ state: 'detached' })
})

await browser.close()

console.log(results.join('\n'))
if (reference) console.log(`\nEnquiry reference received: ${reference}`)
console.log(errors.length ? `\nRuntime errors:\n${[...new Set(errors)].join('\n')}` : '\nNo runtime errors.')
const failed = results.filter((r) => r.startsWith('FAIL')).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
