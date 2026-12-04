/**
 * Loads sample content (database/seed/content.json) into PostgreSQL.
 * Idempotent: existing rows (matched by slug) are left untouched so edits made
 * in the admin dashboard are never overwritten. All seeded projects and
 * testimonials are flagged is_sample = true.
 *
 *   npm run db:seed
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool, withTransaction } from './pool.js'

interface Seed {
  categories: { slug: string; name: string; sortOrder: number }[]
  projects: {
    slug: string; title: string; category: string; location: string; year: number; areaSqft: number
    featured: boolean; sortOrder: number; summary: string; description: string; concept: string
    materials: string[]; images: { url: string; alt: string }[]
  }[]
  services: { slug: string; name: string; sortOrder: number; summary: string; description: string; deliverables: string[]; image: string }[]
  testimonials: { quote: string; author: string; context: string; projectSlug?: string; sortOrder: number }[]
}

const SEED_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '../../../database/seed/content.json')

export async function seed(log: (m: string) => void = console.log) {
  const data: Seed = JSON.parse(readFileSync(SEED_FILE, 'utf8'))

  await withTransaction(async (db) => {
    let c = 0
    for (const cat of data.categories) {
      const r = await db.query(
        `INSERT INTO categories (slug, name, sort_order) VALUES ($1, $2, $3) ON CONFLICT (slug) DO NOTHING`,
        [cat.slug, cat.name, cat.sortOrder],
      )
      c += r.rowCount ?? 0
    }
    log(`categories: ${c} inserted`)

    let s = 0
    for (const svc of data.services) {
      const r = await db.query(
        `INSERT INTO services (slug, name, summary, description, deliverables, image_url, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (slug) DO NOTHING`,
        [svc.slug, svc.name, svc.summary, svc.description, svc.deliverables, svc.image, svc.sortOrder],
      )
      s += r.rowCount ?? 0
    }
    log(`services: ${s} inserted`)

    let p = 0
    for (const proj of data.projects) {
      const r = await db.query<{ id: number }>(
        `INSERT INTO projects (slug, title, category_id, location, year, area_sqft, summary, description, concept,
                               materials, featured, is_sample, status, sort_order)
         SELECT $1, $2, c.id, $4, $5, $6, $7, $8, $9, $10, $11, true, 'published', $12
         FROM categories c WHERE c.slug = $3
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [proj.slug, proj.title, proj.category, proj.location, proj.year, proj.areaSqft, proj.summary, proj.description,
          proj.concept, proj.materials, proj.featured, proj.sortOrder],
      )
      const id = r.rows[0]?.id
      if (!id) continue
      p++
      for (const [i, img] of proj.images.entries()) {
        await db.query(`INSERT INTO project_images (project_id, url, alt, sort_order) VALUES ($1, $2, $3, $4)`, [id, img.url, img.alt, i])
      }
    }
    log(`projects: ${p} inserted`)

    const existing = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM testimonials WHERE is_sample`)
    if (existing.rows[0].n === 0) {
      for (const t of data.testimonials) {
        await db.query(
          `INSERT INTO testimonials (quote, author, context, project_id, is_sample, sort_order)
           VALUES ($1, $2, $3, (SELECT id FROM projects WHERE slug = $4), true, $5)`,
          [t.quote, t.author, t.context, t.projectSlug ?? null, t.sortOrder],
        )
      }
      log(`testimonials: ${data.testimonials.length} inserted`)
    } else {
      log('testimonials: already seeded')
    }
  })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  seed()
    .then(() => pool.end())
    .catch(async (err) => {
      console.error(err)
      await pool.end()
      process.exit(1)
    })
}
