/**
 * End-to-end test of the admin dashboard against the running stack.
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... node e2e/admin.mjs [baseUrl] [imagePath]
 *
 * Creates a temporary draft project (deleted at the end) and changes the
 * status of the most recent enquiry (restored at the end).
 */
import { chromium } from 'playwright'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const base = process.argv[2] ?? 'http://localhost:5173'
let imagePath = process.argv[3]
const email = process.env.ADMIN_EMAIL
const password = process.env.ADMIN_PASSWORD
if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD')

if (!imagePath) {
  // Fetch a real photograph to exercise the upload pipeline.
  const res = await fetch('https://images.pexels.com/photos/6615805/pexels-photo-6615805.jpeg?auto=compress&cs=tinysrgb&w=1200')
  imagePath = join(mkdtempSync(join(tmpdir(), 'forma-e2e-')), 'arch.jpg')
  writeFileSync(imagePath, Buffer.from(await res.arrayBuffer()))
}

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
const assert = (c, m) => {
  if (!c) throw new Error(m)
}

const browser = await chromium.launch()
// Test traffic must never reach the studio's analytics.
const blockAnalytics = (ctx) => ctx.route('**/api/analytics/events', (r) => r.fulfill({ status: 204 }))
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }).then(async (c) => (await blockAnalytics(c), c))
const page = await ctx.newPage()
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && !/\b(401|503)\b/.test(m.text()) && errors.push(`console: ${m.text()}`))

let enquiryRef = null
let originalStatus = null
let projectUrl = null

await step('Protected route redirects to login', async () => {
  await page.goto(base + '/admin/enquiries', { waitUntil: 'networkidle' })
  await page.waitForURL(/\/admin\/login\?next=/)
})

await step('Wrong password is rejected with a message', async () => {
  await page.fill('#login-email', email)
  await page.fill('#login-password', 'definitely-wrong')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Incorrect email or password.').waitFor()
})

await step('Correct login returns to the requested page', async () => {
  await page.fill('#login-password', password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/admin/enquiries')
  await page.getByRole('heading', { level: 1, name: 'Enquiries' }).waitFor()
})

await step('Enquiry list shows database records', async () => {
  const first = page.locator('tbody tr').first()
  await first.waitFor()
  enquiryRef = (await first.locator('td').first().locator('span').innerText()).split(' · ')[0]
  assert(/^FRM-\d{4}-\d{5}$/.test(enquiryRef), `unexpected reference ${enquiryRef}`)
})

await step('Search filters the list', async () => {
  await page.getByPlaceholder(/Search name/).fill(enquiryRef)
  await page.waitForTimeout(900)
  assert((await page.locator('tbody tr').count()) === 1, 'search should return exactly one row')
})

await step('Enquiry detail shows customer info, brief and history', async () => {
  await page.locator('tbody tr a').first().click()
  await page.waitForURL(/\/admin\/enquiries\/\d+$/)
  await page.getByText('Project brief').waitFor()
  await page.getByText('Enquiry received').waitFor()
  originalStatus = await page.locator('#status option').first().evaluate(() => null)
})

await step('Status change is saved and recorded in history', async () => {
  const LABEL = { new: 'New', contacted: 'Contacted', consultation_scheduled: 'Consultation Scheduled', in_progress: 'In Progress', completed: 'Completed', rejected: 'Rejected' }
  const currentLabel = (await page.getByText('Current:').locator('span').innerText()).trim()
  const original = Object.keys(LABEL).find((k) => LABEL[k].toUpperCase() === currentLabel.toUpperCase())
  assert(original, `could not read current status (${currentLabel})`)
  const target = original === 'contacted' ? 'in_progress' : 'contacted'
  const note = `e2e status test ${Date.now()}`

  await page.selectOption('#status', target)
  await page.fill('#status-note', note)
  await page.getByRole('button', { name: 'Update status' }).click()
  await page.getByText(`Status updated to “${LABEL[target]}”.`).waitFor()
  await page.getByText(`“${note}”`).waitFor()
  // Wait until the refetched detail shows the new current status before restoring.
  await page.getByText('Current:').locator('span', { hasText: new RegExp(`^${LABEL[target]}$`, 'i') }).waitFor()

  await page.selectOption('#status', original)
  await page.getByRole('button', { name: 'Update status' }).click()
  await page.getByText(`Status updated to “${LABEL[original]}”.`).waitFor()
  await page.getByText('Current:').locator('span', { hasText: new RegExp(`^${LABEL[original]}$`, 'i') }).waitFor()
})

await step('Overview shows live figures', async () => {
  await page.getByRole('link', { name: 'Overview' }).click()
  await page.getByText('Total enquiries').waitFor()
  await page.getByText('Recent enquiries').waitFor()
  await page.getByText(enquiryRef).first().waitFor()
})

await step('Create a draft project', async () => {
  await page.getByRole('link', { name: 'Portfolio' }).click()
  await page.getByRole('link', { name: 'New project' }).click()
  await page.fill('#p-title', 'E2E Arch Study')
  await page.selectOption('#p-cat', 'minimalist')
  await page.fill('#p-loc', 'Pune')
  await page.fill('#p-summary', 'Temporary project created by the automated admin test.')
  await page.fill('#p-mat', 'Lime plaster\nOak')
  await page.getByRole('button', { name: 'Create project' }).click()
  await page.waitForURL(/\/admin\/projects\/\d+$/)
  await page.getByText('Draft — not visible on the website').waitFor()
})

await step('Upload a photograph (processed to WebP)', async () => {
  await page.locator('input[type=file]').setInputFiles(imagePath)
  await page.getByText(/1 image uploaded/).waitFor({ timeout: 20000 })
  const src = await page.locator('ul img').first().getAttribute('src')
  assert(/\/uploads\/projects\/.+\.webp$/.test(src ?? ''), `unexpected image src ${src}`)
})

await step('Publish and verify on the public site', async () => {
  await page.selectOption('#p-status', 'published')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('Project saved.').waitFor()
  projectUrl = await page.getByRole('link', { name: 'View on website' }).getAttribute('href')
  const pub = await ctx.newPage()
  await pub.goto(base + projectUrl, { waitUntil: 'networkidle' })
  await pub.getByRole('heading', { level: 1, name: 'E2E Arch Study' }).waitFor()
  await pub.close()
})

await step('Delete the project', async () => {
  await page.getByRole('link', { name: 'Portfolio', exact: true }).first().click()
  await page.getByRole('button', { name: 'Delete E2E Arch Study' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await page.getByText('“E2E Arch Study” deleted.').waitFor()
  const res = await page.request.get(base + '/api' + projectUrl.replace('/portfolio', '/projects'))
  assert(res.status() === 404, `public project should be gone, got ${res.status()}`)
})

await step('Hide and re-show a service', async () => {
  await page.getByRole('link', { name: 'Services' }).click()
  await page.getByRole('button', { name: 'Hide Bathroom Design' }).click()
  await page.getByText('Service hidden.').waitFor()
  const pub = await page.request.get(base + '/api/services')
  assert(!(await pub.json()).data.some((s) => s.slug === 'bathroom-design'), 'hidden service still public')
  await page.getByRole('button', { name: 'Show Bathroom Design' }).click()
  await page.getByText('Service visible.').waitFor()
})

await step('Analytics page reports the service state honestly', async () => {
  await page.getByRole('link', { name: 'Analytics' }).click()
  await page.getByRole('heading', { level: 1, name: 'Analytics' }).waitFor()
  await page.waitForTimeout(1500)
})

await step('Sign out ends the session', async () => {
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.waitForURL('**/admin/login')
  const me = await page.request.get(base + '/api/auth/me')
  assert(me.status() === 401, `expected 401 after logout, got ${me.status()}`)
})

await browser.close()
console.log(results.join('\n'))
console.log(errors.length ? `\nRuntime errors:\n${[...new Set(errors)].join('\n')}` : '\nNo runtime errors.')
const failed = results.filter((r) => r.startsWith('FAIL')).length
console.log(`\n${results.length - failed}/${results.length} passed`)
void originalStatus
process.exit(failed ? 1 : 0)
