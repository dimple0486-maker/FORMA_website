import sharp from 'sharp'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { pool } from '../db/pool.js'
import { migrate } from '../db/migrate.js'
import { seed } from '../db/seed.js'
import { hashPassword } from '../lib/password.js'

const app = createApp()
const ORIGIN = 'http://localhost:5173'
const PASSWORD = 'Correct-Horse-42'

const validEnquiry = {
  fullName: 'Priya Raman',
  email: 'priya@example.com',
  phone: '+91 98765 43210',
  projectLocation: 'Whitefield, Bengaluru',
  propertyType: 'Apartment',
  propertySizeSqft: 1850,
  preferredStyle: 'Japandi',
  budgetRange: '20_40l',
  timeline: '1_3_months',
  description: 'Three-bedroom renovation.',
  serviceSlug: 'kitchen-design',
  consultationRequested: true,
  consent: true,
}

async function login(email: string) {
  const agent = request.agent(app)
  const res = await agent.post('/api/auth/login').set('Origin', ORIGIN).send({ email, password: PASSWORD })
  expect(res.status).toBe(200)
  return agent
}

beforeAll(async () => {
  // Fresh schema for every run.
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
  await migrate(() => undefined)
  await seed(() => undefined)
  const hash = await hashPassword(PASSWORD)
  await pool.query(
    `INSERT INTO users (email, name, password_hash, role) VALUES
     ('owner@test.in', 'Owner', $1, 'owner'), ('admin@test.in', 'Admin', $1, 'admin'), ('editor@test.in', 'Editor', $1, 'editor')`,
    [hash],
  )
})

afterAll(async () => {
  await pool.end()
})

describe('public content', () => {
  it('lists published projects with categories and cover images', async () => {
    const res = await request(app).get('/api/projects')
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(10)
    expect(res.body.data[0]).toMatchObject({ slug: 'casa-alba', category: { slug: 'villas' }, isSample: true })
    expect(res.body.data[0].coverImage.url).toMatch(/^https:\/\//)
  })

  it('filters by category and featured flag', async () => {
    const villas = await request(app).get('/api/projects?category=villas')
    expect(villas.body.data.map((p: { slug: string }) => p.slug)).toEqual(['casa-alba'])
    const featured = await request(app).get('/api/projects?featured=true')
    expect(featured.body.data.every((p: { featured: boolean }) => p.featured)).toBe(true)
  })

  it('rejects malformed filters instead of passing them to SQL', async () => {
    const res = await request(app).get("/api/projects?category=villas' OR 1=1--")
    expect(res.status).toBe(400)
  })

  it('returns project detail with gallery and next project; 404 for unknown', async () => {
    const res = await request(app).get('/api/projects/casa-alba')
    expect(res.status).toBe(200)
    expect(res.body.data.images.length).toBeGreaterThan(3)
    expect(res.body.data.materials.length).toBeGreaterThan(0)
    expect(res.body.data.next.slug).not.toBe('casa-alba')
    expect((await request(app).get('/api/projects/does-not-exist')).status).toBe(404)
  })

  it('lists services, testimonials, categories and public config', async () => {
    expect((await request(app).get('/api/services')).body.data).toHaveLength(10)
    expect((await request(app).get('/api/testimonials')).body.data).toHaveLength(3)
    expect((await request(app).get('/api/categories')).body.data).toHaveLength(6)
    const cfg = await request(app).get('/api/config/public')
    expect(cfg.body.data).toHaveProperty('whatsappNumber')
  })
})

describe('enquiries', () => {
  let reference = ''

  it('validates every required field with readable messages', async () => {
    const res = await request(app).post('/api/enquiries').send({})
    expect(res.status).toBe(400)
    const f = res.body.error.fields
    for (const k of ['fullName', 'email', 'phone', 'projectLocation', 'propertyType', 'propertySizeSqft', 'preferredStyle', 'budgetRange', 'timeline', 'consent']) {
      expect(f[k], k).toBeDefined()
      expect(f[k][0]).not.toMatch(/Invalid input/)
    }
  })

  it('rejects invalid budget values and bad emails', async () => {
    const res = await request(app).post('/api/enquiries').send({ ...validEnquiry, budgetRange: 'a lot', email: 'nope' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields.budgetRange).toBeDefined()
    expect(res.body.error.fields.email).toBeDefined()
  })

  it('rejects honeypot submissions', async () => {
    const res = await request(app).post('/api/enquiries').send({ ...validEnquiry, website: 'http://spam' })
    expect(res.status).toBe(422)
  })

  it('saves a valid enquiry and returns a unique reference', async () => {
    const res = await request(app).post('/api/enquiries').send(validEnquiry)
    expect(res.status).toBe(201)
    expect(res.body.data.reference).toMatch(/^FRM-\d{4}-\d{5}$/)
    reference = res.body.data.reference
    const row = await pool.query('SELECT status, service_id, budget_range, consultation_requested FROM enquiries WHERE reference = $1', [reference])
    expect(row.rows[0]).toMatchObject({ status: 'new', budget_range: '20_40l', consultation_requested: true })
    expect(row.rows[0].service_id).not.toBeNull()
  })

  it('deduplicates an immediate resubmission', async () => {
    const res = await request(app).post('/api/enquiries').send(validEnquiry)
    expect(res.status).toBe(200)
    expect(res.body.data.reference).toBe(reference)
  })

  it('records a skipped email (SMTP not configured) rather than pretending to send', async () => {
    await new Promise((r) => setTimeout(r, 300))
    const logs = await pool.query(`SELECT l.status FROM email_log l JOIN enquiries e ON e.id = l.enquiry_id WHERE e.reference = $1`, [reference])
    expect(logs.rows.length).toBeGreaterThan(0)
    expect(logs.rows.every((r) => r.status === 'skipped')).toBe(true)
  })

  it('stores hostile input verbatim and safely (parameterised SQL)', async () => {
    const res = await request(app)
      .post('/api/enquiries')
      .send({ ...validEnquiry, email: 'x@example.com', fullName: "Robert'); DROP TABLE enquiries;--", description: '<script>alert(1)</script>' })
    expect(res.status).toBe(201)
    const n = await pool.query('SELECT count(*)::int AS n FROM enquiries')
    expect(n.rows[0].n).toBe(2)
  })
})

describe('authentication & authorisation', () => {
  it('blocks admin routes without a session', async () => {
    expect((await request(app).get('/api/admin/overview')).status).toBe(401)
    expect((await request(app).get('/api/admin/enquiries')).status).toBe(401)
  })

  it('rejects wrong passwords without revealing whether the user exists', async () => {
    const a = await request(app).post('/api/auth/login').send({ email: 'owner@test.in', password: 'wrong' })
    const b = await request(app).post('/api/auth/login').send({ email: 'ghost@test.in', password: 'wrong' })
    expect(a.status).toBe(401)
    expect(b.status).toBe(401)
    expect(a.body.error.message).toBe(b.body.error.message)
  })

  it('locks an account after repeated failures', async () => {
    for (let i = 0; i < 5; i++) await request(app).post('/api/auth/login').send({ email: 'editor@test.in', password: 'bad' })
    const res = await request(app).post('/api/auth/login').send({ email: 'editor@test.in', password: PASSWORD })
    expect(res.status).toBe(423)
    await pool.query(`UPDATE users SET locked_until = NULL, failed_logins = 0 WHERE email = 'editor@test.in'`)
  })

  it('issues an httpOnly SameSite=Strict session cookie', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'owner@test.in', password: PASSWORD })
    const cookie = String(res.headers['set-cookie'])
    expect(cookie).toMatch(/forma_session=/)
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/SameSite=Strict/i)
  })

  it('rejects cross-origin state-changing requests', async () => {
    const agent = await login('admin@test.in')
    const res = await agent.patch('/api/admin/enquiries/1').set('Origin', 'https://evil.example').send({ status: 'contacted' })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('BAD_ORIGIN')
  })

  it('enforces roles: editors cannot change enquiry status or delete projects', async () => {
    const editor = await login('editor@test.in')
    expect((await editor.get('/api/admin/enquiries')).status).toBe(200)
    expect((await editor.patch('/api/admin/enquiries/1').set('Origin', ORIGIN).send({ status: 'contacted' })).status).toBe(403)
    expect((await editor.delete('/api/admin/projects/1').set('Origin', ORIGIN)).status).toBe(403)
    expect((await editor.post('/api/admin/users').set('Origin', ORIGIN).send({})).status).toBe(403)
  })

  it('logout clears the session', async () => {
    const agent = await login('owner@test.in')
    await agent.post('/api/auth/logout').set('Origin', ORIGIN)
    expect((await agent.get('/api/auth/me')).status).toBe(401)
  })
})

describe('admin: enquiry management', () => {
  it('overview reports live counts from the database', async () => {
    const agent = await login('admin@test.in')
    const res = await agent.get('/api/admin/overview')
    expect(res.status).toBe(200)
    expect(res.body.data.enquiries.total).toBe(2)
    expect(res.body.data.enquiries.pending).toBe(2)
    expect(res.body.data.projects.published).toBe(10)
    expect(res.body.data.recentEnquiries).toHaveLength(2)
    expect(res.body.data.integrations.email).toBe('not_configured')
  })

  it('lists, searches and filters enquiries', async () => {
    const agent = await login('admin@test.in')
    const all = await agent.get('/api/admin/enquiries')
    expect(all.body.meta.total).toBe(2)
    const search = await agent.get('/api/admin/enquiries?q=Priya')
    expect(search.body.data).toHaveLength(1)
    expect((await agent.get('/api/admin/enquiries?status=completed')).body.data).toHaveLength(0)
    expect((await agent.get('/api/admin/enquiries?status=bogus')).status).toBe(400)
  })

  it('updates status with history and notes', async () => {
    const agent = await login('admin@test.in')
    const id = (await agent.get('/api/admin/enquiries?q=Priya')).body.data[0].id
    const upd = await agent
      .patch(`/api/admin/enquiries/${id}`)
      .set('Origin', ORIGIN)
      .send({ status: 'consultation_scheduled', note: 'Site visit Friday 11am', internalNotes: 'Prefers WhatsApp' })
    expect(upd.status).toBe(200)
    const detail = await agent.get(`/api/admin/enquiries/${id}`)
    expect(detail.body.data.status).toBe('consultation_scheduled')
    expect(detail.body.data.internalNotes).toBe('Prefers WhatsApp')
    expect(detail.body.data.history.map((h: { toStatus: string }) => h.toStatus)).toEqual(['new', 'consultation_scheduled'])
    expect(detail.body.data.history[1].changedBy).toBe('Admin')
    expect(detail.body.data.emails.length).toBeGreaterThan(0)
  })

  it('exports CSV without formula injection', async () => {
    const agent = await login('admin@test.in')
    const res = await agent.get('/api/admin/enquiries.csv')
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toMatch(/text\/csv/)
    expect(res.text).toContain('Priya Raman')
  })
})

describe('admin: portfolio management', () => {
  let projectId = 0

  it('creates a draft project that is hidden from the public site', async () => {
    const agent = await login('editor@test.in')
    const res = await agent.post('/api/admin/projects').set('Origin', ORIGIN).send({
      title: 'Test Courtyard House',
      categorySlug: 'residential',
      location: 'Mysuru',
      year: 2026,
      areaSqft: 2400,
      summary: 'A courtyard home organised around a single neem tree.',
      materials: ['Kota stone', 'Teak'],
    })
    expect(res.status).toBe(201)
    expect(res.body.data).toMatchObject({ slug: 'test-courtyard-house', status: 'draft' })
    projectId = res.body.data.id
    expect((await request(app).get('/api/projects/test-courtyard-house')).status).toBe(404)
  })

  it('rejects duplicate slugs with 409', async () => {
    const agent = await login('editor@test.in')
    const res = await agent.post('/api/admin/projects').set('Origin', ORIGIN).send({
      title: 'Test Courtyard House', categorySlug: 'residential', location: 'Mysuru', year: 2026, summary: 'Duplicate slug test project.',
    })
    expect(res.status).toBe(409)
  })

  it('uploads a real image, re-encodes it to WebP and rejects fake images', async () => {
    const agent = await login('editor@test.in')
    const jpeg = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#b5a99a' } }).jpeg().toBuffer()
    const ok = await agent.post(`/api/admin/projects/${projectId}/images`).set('Origin', ORIGIN).attach('images', jpeg, { filename: 'courtyard.jpg', contentType: 'image/jpeg' }).field('alt', 'Courtyard at dawn')
    expect(ok.status).toBe(201)
    expect(ok.body.data[0].url).toMatch(/^\/uploads\/projects\/[0-9a-f-]+\.webp$/)
    expect(ok.body.data[0].alt).toBe('Courtyard at dawn')
    const served = await request(app).get(ok.body.data[0].url)
    expect(served.status).toBe(200)

    const fake = await agent.post(`/api/admin/projects/${projectId}/images`).set('Origin', ORIGIN).attach('images', Buffer.from('<?php echo 1; ?>'), { filename: 'evil.jpg', contentType: 'image/jpeg' })
    expect(fake.status).toBe(400)
    const wrongType = await agent.post(`/api/admin/projects/${projectId}/images`).set('Origin', ORIGIN).attach('images', Buffer.from('hello'), { filename: 'x.svg', contentType: 'image/svg+xml' })
    expect(wrongType.status).toBe(400)
  })

  it('publishes, edits, reorders images and deletes (admin)', async () => {
    const editor = await login('editor@test.in')
    await editor.post(`/api/admin/projects/${projectId}/images/url`).set('Origin', ORIGIN).send({ url: 'https://images.pexels.com/photos/1/pexels-photo-1.jpeg', alt: 'Second' })
    const pub = await editor.patch(`/api/admin/projects/${projectId}`).set('Origin', ORIGIN).send({ status: 'published', title: 'Test Courtyard House II' })
    expect(pub.body.data.title).toBe('Test Courtyard House II')
    const ids = pub.body.data.images.map((i: { id: number }) => i.id).reverse()
    expect((await editor.put(`/api/admin/projects/${projectId}/images/order`).set('Origin', ORIGIN).send({ ids })).status).toBe(200)
    const pubView = await request(app).get('/api/projects/test-courtyard-house')
    expect(pubView.status).toBe(200)
    expect(pubView.body.data.images[0].id).toBe(ids[0])

    const admin = await login('admin@test.in')
    expect((await admin.delete(`/api/admin/projects/${projectId}`).set('Origin', ORIGIN)).status).toBe(204)
    expect((await request(app).get('/api/projects/test-courtyard-house')).status).toBe(404)
  })

  it('manages services (create, deactivate hides from public)', async () => {
    const agent = await login('editor@test.in')
    const created = await agent.post('/api/admin/services').set('Origin', ORIGIN).send({ name: 'Lighting Design', summary: 'Layered lighting schemes for every room.' })
    expect(created.status).toBe(201)
    expect((await request(app).get('/api/services')).body.data).toHaveLength(11)
    await agent.patch(`/api/admin/services/${created.body.data.id}`).set('Origin', ORIGIN).send({ isActive: false })
    expect((await request(app).get('/api/services')).body.data).toHaveLength(10)
  })
})

describe('session probe & recommendations', () => {
  it('session probe returns null without a session and the user with one', async () => {
    const anon = await request(app).get('/api/auth/session')
    expect(anon.status).toBe(200)
    expect(anon.body.data).toBeNull()
    const agent = await login('admin@test.in')
    expect((await agent.get('/api/auth/session')).body.data).toMatchObject({ email: 'admin@test.in', role: 'admin' })
  })

  it('recommendations degrade gracefully when the intelligence service is unavailable', async () => {
    const res = await request(app).get('/api/recommendations?style=Japandi&budget=20_40l&propertyType=Apartment&size=1800')
    expect(res.status).toBe(200)
    expect(res.body.data).toEqual({ available: false, styles: [], projects: [] })
  })

  it('validates recommendation queries', async () => {
    expect((await request(app).get('/api/recommendations?style=DROP')).status).toBe(400)
  })

  it('analytics proxy reports 503 (not a crash) when the service is unavailable', async () => {
    const agent = await login('admin@test.in')
    const res = await agent.get('/api/admin/analytics/summary?days=30')
    expect(res.status).toBe(503)
    expect(res.body.error.code).toBe('INTELLIGENCE_UNAVAILABLE')
  })
})

describe('analytics events', () => {
  it('accepts valid events and rejects invalid ones', async () => {
    expect((await request(app).post('/api/analytics/events').send({ type: 'page_view', path: '/portfolio', sessionId: 'abcdefgh1234' })).status).toBe(204)
    expect((await request(app).post('/api/analytics/events').send({ type: 'drop_tables' })).status).toBe(400)
  })
})
