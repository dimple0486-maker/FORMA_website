import { Router } from 'express'
import { z } from 'zod'
import { query } from '../../db/pool.js'
import { badRequest, notFound } from '../../lib/errors.js'
import { idParam, parse, slugify } from '../../lib/validate.js'
import { requireRole } from '../../middleware/auth.js'
import { uploadLimiter } from '../../middleware/security.js'
import { imageUpload, removeStoredImage, storeImage } from '../../services/storage.js'
import { toService, toTestimonial, type ServiceRow, type TestimonialRow } from './mappers.js'

/** Admin management of services and testimonials. */
export const adminContentRouter = Router()

const imageUrl = z
  .string()
  .trim()
  .refine((u) => /^https:\/\/images\.pexels\.com\/photos\/\d+\/[\w.-]+\.(jpe?g|png|webp)(\?.*)?$/.test(u) || /^\/uploads\/services\/[0-9a-f-]{36}\.webp$/.test(u), {
    error: 'Paste a Pexels photo URL, or upload an image.',
  })

// ── Services ────────────────────────────────────────────────────────────────
const serviceBody = z.object({
  name: z.string().trim().min(2, { error: 'Name is required.' }).max(120),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80).optional(),
  summary: z.string().trim().min(10, { error: 'Write a one-line summary.' }).max(300),
  description: z.string().trim().max(5000).default(''),
  deliverables: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  image: imageUrl.nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
})

adminContentRouter.get('/services', async (_req, res) => {
  const { rows } = await query<ServiceRow>('SELECT * FROM services ORDER BY sort_order, id')
  res.json({ data: rows.map(toService) })
})

adminContentRouter.post('/services', async (req, res) => {
  const b = parse(serviceBody, req.body)
  const { rows } = await query<ServiceRow>(
    `INSERT INTO services (slug, name, summary, description, deliverables, image_url, is_active, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [b.slug ?? slugify(b.name), b.name, b.summary, b.description, b.deliverables, b.image ?? null, b.isActive, b.sortOrder],
  )
  res.status(201).json({ data: toService(rows[0]) })
})

adminContentRouter.patch('/services/:id', async (req, res) => {
  const id = idParam(req.params.id)
  const b = parse(serviceBody.partial(), req.body)
  const map: Record<string, unknown> = {
    name: b.name, slug: b.slug, summary: b.summary, description: b.description, deliverables: b.deliverables,
    image_url: b.image, is_active: b.isActive, sort_order: b.sortOrder,
  }
  const entries = Object.entries(map).filter(([, v]) => v !== undefined)
  if (!entries.length) throw badRequest('Nothing to update.')
  const { rows } = await query<ServiceRow>(
    `UPDATE services SET ${entries.map(([k], i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
    [id, ...entries.map(([, v]) => v)],
  )
  if (!rows[0]) throw notFound('Service')
  res.json({ data: toService(rows[0]) })
})

adminContentRouter.post('/services/:id/image', uploadLimiter, imageUpload.single('image'), async (req, res) => {
  const id = idParam(req.params.id)
  if (!req.file) throw badRequest('Choose an image to upload.')
  const cur = await query<{ image_url: string | null }>('SELECT image_url FROM services WHERE id = $1', [id])
  if (!cur.rows[0]) throw notFound('Service')
  const stored = await storeImage(req.file.buffer, 'services', req.file.originalname)
  const { rows } = await query<ServiceRow>('UPDATE services SET image_url = $2 WHERE id = $1 RETURNING *', [id, stored.url])
  const old = cur.rows[0].image_url
  if (old?.startsWith('/uploads/')) await removeStoredImage(old.replace('/uploads/', ''))
  res.json({ data: toService(rows[0]) })
})

adminContentRouter.delete('/services/:id', requireRole('admin'), async (req, res) => {
  const id = idParam(req.params.id)
  const r = await query<{ image_url: string | null }>('DELETE FROM services WHERE id = $1 RETURNING image_url', [id])
  if (!r.rows[0]) throw notFound('Service')
  if (r.rows[0].image_url?.startsWith('/uploads/')) await removeStoredImage(r.rows[0].image_url.replace('/uploads/', ''))
  res.status(204).end()
})

// ── Testimonials ────────────────────────────────────────────────────────────
const testimonialBody = z.object({
  quote: z.string().trim().min(10, { error: 'Quote must be at least 10 characters.' }).max(600),
  author: z.string().trim().min(2).max(120),
  context: z.string().trim().max(160).default(''),
  projectId: z.number().int().positive().nullable().optional(),
  isSample: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
})

const TESTIMONIAL_SELECT = 'SELECT t.*, p.slug AS project_slug FROM testimonials t LEFT JOIN projects p ON p.id = t.project_id'

adminContentRouter.get('/testimonials', async (_req, res) => {
  const { rows } = await query<TestimonialRow>(`${TESTIMONIAL_SELECT} ORDER BY t.sort_order, t.id`)
  res.json({ data: rows.map(toTestimonial) })
})

adminContentRouter.post('/testimonials', async (req, res) => {
  const b = parse(testimonialBody, req.body)
  const { rows } = await query<{ id: number }>(
    `INSERT INTO testimonials (quote, author, context, project_id, is_sample, is_published, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [b.quote, b.author, b.context, b.projectId ?? null, b.isSample, b.isPublished, b.sortOrder],
  )
  const t = await query<TestimonialRow>(`${TESTIMONIAL_SELECT} WHERE t.id = $1`, [rows[0].id])
  res.status(201).json({ data: toTestimonial(t.rows[0]) })
})

adminContentRouter.patch('/testimonials/:id', async (req, res) => {
  const id = idParam(req.params.id)
  const b = parse(testimonialBody.partial(), req.body)
  const map: Record<string, unknown> = {
    quote: b.quote, author: b.author, context: b.context, project_id: b.projectId, is_sample: b.isSample,
    is_published: b.isPublished, sort_order: b.sortOrder,
  }
  const entries = Object.entries(map).filter(([, v]) => v !== undefined)
  if (!entries.length) throw badRequest('Nothing to update.')
  const r = await query(`UPDATE testimonials SET ${entries.map(([k], i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1`, [id, ...entries.map(([, v]) => v)])
  if (!r.rowCount) throw notFound('Testimonial')
  const t = await query<TestimonialRow>(`${TESTIMONIAL_SELECT} WHERE t.id = $1`, [id])
  res.json({ data: toTestimonial(t.rows[0]) })
})

adminContentRouter.delete('/testimonials/:id', requireRole('admin'), async (req, res) => {
  const r = await query('DELETE FROM testimonials WHERE id = $1', [idParam(req.params.id)])
  if (!r.rowCount) throw notFound('Testimonial')
  res.status(204).end()
})
