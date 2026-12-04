import { Router } from 'express'
import { z } from 'zod'
import { env } from '../../config/env.js'
import { query } from '../../db/pool.js'
import { notFound } from '../../lib/errors.js'
import { parse } from '../../lib/validate.js'
import { PROJECT_SELECT, toProjectDetail, toProjectSummary, toService, toTestimonial, type ImageRow, type ProjectRow, type ServiceRow, type TestimonialRow } from './mappers.js'

export const publicContentRouter = Router()

/** Short shared-cache window for public content; admins see changes within a minute. */
const cache = (seconds: number) => (_req: unknown, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
  res.setHeader('Cache-Control', `public, max-age=${seconds}, stale-while-revalidate=300`)
  next()
}

publicContentRouter.get('/config/public', cache(300), (_req, res) => {
  res.json({
    data: {
      whatsappNumber: env.WHATSAPP_NUMBER ?? null,
      email: env.STUDIO_EMAIL ?? null,
      phone: env.STUDIO_PHONE ?? null,
    },
  })
})

publicContentRouter.get('/categories', cache(60), async (_req, res) => {
  const { rows } = await query('SELECT slug, name, sort_order AS "sortOrder" FROM categories ORDER BY sort_order, name')
  res.json({ data: rows })
})

const listQuery = z.object({
  category: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
  featured: z.enum(['true', 'false']).optional(),
})

publicContentRouter.get('/projects', cache(60), async (req, res) => {
  const q = parse(listQuery, req.query)
  const where = [`p.status = 'published'`]
  const params: unknown[] = []
  if (q.category) {
    params.push(q.category)
    where.push(`c.slug = $${params.length}`)
  }
  if (q.featured === 'true') where.push('p.featured')
  const { rows } = await query<ProjectRow>(`${PROJECT_SELECT} WHERE ${where.join(' AND ')} ORDER BY p.sort_order, p.id`, params)
  res.json({ data: rows.map(toProjectSummary) })
})

publicContentRouter.get('/projects/:slug', cache(60), async (req, res) => {
  const slug = parse(z.string().regex(/^[a-z0-9-]{1,80}$/), req.params.slug)
  const { rows } = await query<ProjectRow>(`${PROJECT_SELECT} WHERE p.slug = $1 AND p.status = 'published'`, [slug])
  const project = rows[0]
  if (!project) throw notFound('Project')

  const [images, next] = await Promise.all([
    query<ImageRow>('SELECT id, url, alt, caption, width, height, sort_order FROM project_images WHERE project_id = $1 ORDER BY sort_order, id', [project.id]),
    query<ProjectRow>(
      `${PROJECT_SELECT} WHERE p.status = 'published' AND p.id <> $1
       ORDER BY (p.sort_order, p.id) > ($2::int, $1::int) DESC, p.sort_order, p.id LIMIT 1`,
      [project.id, project.sort_order],
    ),
  ])
  res.json({ data: { ...toProjectDetail(project, images.rows), next: next.rows[0] ? toProjectSummary(next.rows[0]) : null } })
})

publicContentRouter.get('/services', cache(60), async (_req, res) => {
  const { rows } = await query<ServiceRow>('SELECT * FROM services WHERE is_active ORDER BY sort_order, id')
  res.json({ data: rows.map(toService) })
})

publicContentRouter.get('/testimonials', cache(60), async (_req, res) => {
  const { rows } = await query<TestimonialRow>(
    `SELECT t.*, p.slug AS project_slug FROM testimonials t LEFT JOIN projects p ON p.id = t.project_id
     WHERE t.is_published ORDER BY t.sort_order, t.id`,
  )
  res.json({ data: rows.map(toTestimonial) })
})
