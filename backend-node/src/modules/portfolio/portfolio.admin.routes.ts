import { Router } from 'express'
import { z } from 'zod'
import { query, withTransaction } from '../../db/pool.js'
import { badRequest, notFound } from '../../lib/errors.js'
import { idParam, parse, slugify } from '../../lib/validate.js'
import { requireRole } from '../../middleware/auth.js'
import { uploadLimiter } from '../../middleware/security.js'
import { imageUpload, removeStoredImage, storeImage } from '../../services/storage.js'
import { PROJECT_SELECT, toAdminProject, toImage, toProjectDetail, type ImageRow, type ProjectRow } from '../content/mappers.js'

export const adminPortfolioRouter = Router()

const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: 'Use lowercase letters, numbers and hyphens only.' }).max(80)
const httpsImageUrl = z
  .url({ error: 'Enter a valid image URL.' })
  .refine((u) => /^https:\/\/images\.pexels\.com\/photos\/\d+\/[\w.-]+\.(jpe?g|png|webp)(\?.*)?$/.test(u), {
    error: 'Paste a Pexels photo URL (images.pexels.com/photos/…), or upload the image file instead.',
  })

const projectBody = z.object({
  title: z.string().trim().min(2, { error: 'Title is required.' }).max(120),
  slug: slugSchema.optional(),
  categorySlug: z.string().regex(/^[a-z0-9-]+$/, { error: 'Choose a category.' }),
  location: z.string().trim().min(2, { error: 'Location is required.' }).max(160),
  year: z.coerce.number().int().min(1990).max(2100),
  areaSqft: z.coerce.number().int().positive().max(5_000_000).nullable().optional(),
  summary: z.string().trim().min(10, { error: 'Write a short summary (10+ characters).' }).max(400),
  description: z.string().trim().max(10_000).default(''),
  concept: z.string().trim().max(5_000).default(''),
  materials: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  featured: z.boolean().default(false),
  isSample: z.boolean().default(false),
  status: z.enum(['draft', 'published']).default('draft'),
  sortOrder: z.coerce.number().int().min(0).max(100_000).default(0),
})

async function loadProject(id: number) {
  const { rows } = await query<ProjectRow>(`${PROJECT_SELECT} WHERE p.id = $1`, [id])
  if (!rows[0]) throw notFound('Project')
  const images = await query<ImageRow>('SELECT id, url, alt, caption, width, height, sort_order, storage_key FROM project_images WHERE project_id = $1 ORDER BY sort_order, id', [id])
  return { ...toProjectDetail(rows[0], images.rows), status: rows[0].status, sortOrder: rows[0].sort_order, createdAt: rows[0].created_at, updatedAt: rows[0].updated_at }
}

async function categoryId(slug: string) {
  const { rows } = await query<{ id: number }>('SELECT id FROM categories WHERE slug = $1', [slug])
  if (!rows[0]) throw badRequest('Unknown category.', { categorySlug: ['Choose a valid category.'] })
  return rows[0].id
}

// ── Projects ────────────────────────────────────────────────────────────────
adminPortfolioRouter.get('/projects', async (req, res) => {
  const status = parse(z.enum(['draft', 'published']).optional(), req.query.status)
  const { rows } = await query<ProjectRow>(`${PROJECT_SELECT} ${status ? 'WHERE p.status = $1' : ''} ORDER BY p.sort_order, p.id`, status ? [status] : [])
  res.json({ data: rows.map(toAdminProject) })
})

adminPortfolioRouter.get('/projects/:id', async (req, res) => {
  res.json({ data: await loadProject(idParam(req.params.id)) })
})

adminPortfolioRouter.post('/projects', async (req, res) => {
  const b = parse(projectBody, req.body)
  const slug = b.slug ?? slugify(b.title)
  if (!slug) throw badRequest('Could not derive a URL slug from the title.', { slug: ['Enter a slug.'] })
  const cat = await categoryId(b.categorySlug)
  const { rows } = await query<{ id: number }>(
    `INSERT INTO projects (slug, title, category_id, location, year, area_sqft, summary, description, concept, materials,
                           featured, is_sample, status, sort_order, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [slug, b.title, cat, b.location, b.year, b.areaSqft ?? null, b.summary, b.description, b.concept, b.materials,
      b.featured, b.isSample, b.status, b.sortOrder, req.user!.id],
  )
  res.status(201).json({ data: await loadProject(rows[0].id) })
})

adminPortfolioRouter.patch('/projects/:id', async (req, res) => {
  const id = idParam(req.params.id)
  const b = parse(projectBody.partial(), req.body)
  const map: Record<string, unknown> = {
    title: b.title, slug: b.slug, location: b.location, year: b.year, area_sqft: b.areaSqft, summary: b.summary,
    description: b.description, concept: b.concept, materials: b.materials, featured: b.featured, is_sample: b.isSample,
    status: b.status, sort_order: b.sortOrder,
  }
  if (b.categorySlug) map.category_id = await categoryId(b.categorySlug)
  const entries = Object.entries(map).filter(([, v]) => v !== undefined)
  if (!entries.length) throw badRequest('Nothing to update.')
  // Column names come from the fixed whitelist above, values are parameterised.
  const sets = entries.map(([k], i) => `${k} = $${i + 2}`)
  const r = await query(`UPDATE projects SET ${sets.join(', ')} WHERE id = $1`, [id, ...entries.map(([, v]) => v)])
  if (!r.rowCount) throw notFound('Project')
  res.json({ data: await loadProject(id) })
})

adminPortfolioRouter.delete('/projects/:id', requireRole('admin'), async (req, res) => {
  const id = idParam(req.params.id)
  const keys = await withTransaction(async (db) => {
    const imgs = await db.query<{ storage_key: string | null }>('SELECT storage_key FROM project_images WHERE project_id = $1', [id])
    const r = await db.query('DELETE FROM projects WHERE id = $1', [id])
    if (!r.rowCount) throw notFound('Project')
    return imgs.rows.map((i) => i.storage_key)
  })
  await Promise.all(keys.map(removeStoredImage))
  res.status(204).end()
})

// ── Project images ──────────────────────────────────────────────────────────
async function assertProject(id: number) {
  const r = await query('SELECT 1 FROM projects WHERE id = $1', [id])
  if (!r.rowCount) throw notFound('Project')
}

adminPortfolioRouter.post('/projects/:id/images', uploadLimiter, imageUpload.array('images', 12), async (req, res) => {
  const id = idParam(req.params.id)
  await assertProject(id)
  const files = (req.files as Express.Multer.File[] | undefined) ?? []
  if (!files.length) throw badRequest('Choose at least one image to upload.')
  const alts = ([] as string[]).concat((req.body?.alt as string | string[] | undefined) ?? [])

  // Validate + process every file before inserting any row.
  const stored = []
  try {
    for (const f of files) stored.push(await storeImage(f.buffer, 'projects', f.originalname))
  } catch (err) {
    await Promise.all(stored.map((s) => removeStoredImage(s.storageKey)))
    throw err
  }
  const { rows: maxRows } = await query<{ m: number }>('SELECT coalesce(max(sort_order), -1) AS m FROM project_images WHERE project_id = $1', [id])
  const inserted: ImageRow[] = []
  for (const [i, s] of stored.entries()) {
    const alt = (alts[i] ?? '').toString().trim().slice(0, 240) || files[i].originalname.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').slice(0, 240)
    const r = await query<ImageRow>(
      `INSERT INTO project_images (project_id, url, storage_key, alt, width, height, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, url, alt, caption, width, height, sort_order, storage_key`,
      [id, s.url, s.storageKey, alt, s.width, s.height, maxRows[0].m + 1 + i],
    )
    inserted.push(r.rows[0])
  }
  await query('UPDATE projects SET updated_at = now() WHERE id = $1', [id])
  res.status(201).json({ data: inserted.map(toImage) })
})

adminPortfolioRouter.post('/projects/:id/images/url', async (req, res) => {
  const id = idParam(req.params.id)
  const b = parse(z.object({ url: httpsImageUrl, alt: z.string().trim().max(240).default(''), caption: z.string().trim().max(240).nullable().optional() }), req.body)
  await assertProject(id)
  const r = await query<ImageRow>(
    `INSERT INTO project_images (project_id, url, alt, caption, sort_order)
     VALUES ($1, $2, $3, $4, (SELECT coalesce(max(sort_order), -1) + 1 FROM project_images WHERE project_id = $1))
     RETURNING id, url, alt, caption, width, height, sort_order, storage_key`,
    [id, b.url, b.alt, b.caption ?? null],
  )
  res.status(201).json({ data: toImage(r.rows[0]) })
})

adminPortfolioRouter.patch('/projects/:id/images/:imageId', async (req, res) => {
  const id = idParam(req.params.id)
  const imageId = idParam(req.params.imageId)
  const b = parse(z.object({ alt: z.string().trim().max(240).optional(), caption: z.string().trim().max(240).nullable().optional() }), req.body)
  const r = await query<ImageRow>(
    `UPDATE project_images SET alt = coalesce($3, alt), caption = CASE WHEN $4::boolean THEN $5 ELSE caption END
     WHERE id = $2 AND project_id = $1 RETURNING id, url, alt, caption, width, height, sort_order, storage_key`,
    [id, imageId, b.alt ?? null, b.caption !== undefined, b.caption ?? null],
  )
  if (!r.rows[0]) throw notFound('Image')
  res.json({ data: toImage(r.rows[0]) })
})

adminPortfolioRouter.put('/projects/:id/images/order', async (req, res) => {
  const id = idParam(req.params.id)
  const { ids } = parse(z.object({ ids: z.array(z.number().int().positive()).min(1).max(200) }), req.body)
  await withTransaction(async (db) => {
    const cur = await db.query<{ id: number }>('SELECT id FROM project_images WHERE project_id = $1', [id])
    const known = new Set(cur.rows.map((r) => r.id))
    if (ids.length !== known.size || !ids.every((i) => known.has(i))) throw badRequest('The image list does not match this project’s images.')
    for (const [i, imageId] of ids.entries()) await db.query('UPDATE project_images SET sort_order = $1 WHERE id = $2', [i, imageId])
    await db.query('UPDATE projects SET updated_at = now() WHERE id = $1', [id])
  })
  res.json({ data: { ok: true } })
})

adminPortfolioRouter.delete('/projects/:id/images/:imageId', async (req, res) => {
  const id = idParam(req.params.id)
  const imageId = idParam(req.params.imageId)
  const r = await query<{ storage_key: string | null }>('DELETE FROM project_images WHERE id = $1 AND project_id = $2 RETURNING storage_key', [imageId, id])
  if (!r.rows[0]) throw notFound('Image')
  await removeStoredImage(r.rows[0].storage_key)
  res.status(204).end()
})

// ── Categories ──────────────────────────────────────────────────────────────
adminPortfolioRouter.get('/categories', async (_req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.slug, c.name, c.sort_order AS "sortOrder", count(p.id)::int AS "projectCount"
     FROM categories c LEFT JOIN projects p ON p.category_id = c.id GROUP BY c.id ORDER BY c.sort_order, c.name`,
  )
  res.json({ data: rows })
})

const categoryBody = z.object({ name: z.string().trim().min(2).max(80), slug: slugSchema.optional(), sortOrder: z.coerce.number().int().min(0).default(0) })

adminPortfolioRouter.post('/categories', requireRole('admin'), async (req, res) => {
  const b = parse(categoryBody, req.body)
  const { rows } = await query('INSERT INTO categories (slug, name, sort_order) VALUES ($1, $2, $3) RETURNING id, slug, name, sort_order AS "sortOrder"', [
    b.slug ?? slugify(b.name), b.name, b.sortOrder,
  ])
  res.status(201).json({ data: rows[0] })
})

adminPortfolioRouter.patch('/categories/:id', requireRole('admin'), async (req, res) => {
  const id = idParam(req.params.id)
  const b = parse(categoryBody.partial(), req.body)
  const r = await query('UPDATE categories SET name = coalesce($2, name), slug = coalesce($3, slug), sort_order = coalesce($4, sort_order) WHERE id = $1 RETURNING id, slug, name, sort_order AS "sortOrder"', [
    id, b.name ?? null, b.slug ?? null, b.sortOrder ?? null,
  ])
  if (!r.rows[0]) throw notFound('Category')
  res.json({ data: r.rows[0] })
})

adminPortfolioRouter.delete('/categories/:id', requireRole('admin'), async (req, res) => {
  const id = idParam(req.params.id)
  const used = await query<{ n: number }>('SELECT count(*)::int AS n FROM projects WHERE category_id = $1', [id])
  if (used.rows[0].n > 0) throw badRequest(`This category still has ${used.rows[0].n} project(s). Move them to another category first.`)
  const r = await query('DELETE FROM categories WHERE id = $1', [id])
  if (!r.rowCount) throw notFound('Category')
  res.status(204).end()
})
