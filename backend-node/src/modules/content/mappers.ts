/** DB row → API JSON shapes (camelCase). Must match frontend/src/lib/types.ts. */

export interface ProjectRow {
  id: number
  slug: string
  title: string
  category_slug: string
  category_name: string
  location: string
  year: number
  area_sqft: number | null
  summary: string
  description: string
  concept: string
  materials: string[]
  featured: boolean
  is_sample: boolean
  status: 'draft' | 'published'
  sort_order: number
  cover: { id: number; url: string; alt: string } | null
  image_count?: number
  created_at: Date
  updated_at: Date
}

export const PROJECT_SELECT = `
  SELECT p.id, p.slug, p.title, c.slug AS category_slug, c.name AS category_name, p.location, p.year, p.area_sqft,
         p.summary, p.description, p.concept, p.materials, p.featured, p.is_sample, p.status, p.sort_order,
         p.created_at, p.updated_at,
         (SELECT json_build_object('id', i.id, 'url', i.url, 'alt', i.alt)
            FROM project_images i WHERE i.project_id = p.id ORDER BY i.sort_order, i.id LIMIT 1) AS cover,
         (SELECT count(*)::int FROM project_images i WHERE i.project_id = p.id) AS image_count
  FROM projects p JOIN categories c ON c.id = p.category_id`

export function toProjectSummary(r: ProjectRow) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    category: { slug: r.category_slug, name: r.category_name },
    location: r.location,
    year: r.year,
    areaSqft: r.area_sqft,
    summary: r.summary,
    featured: r.featured,
    isSample: r.is_sample,
    coverImage: r.cover,
  }
}

export interface ImageRow {
  id: number
  url: string
  alt: string
  caption: string | null
  width: number | null
  height: number | null
  sort_order: number
  storage_key?: string | null
}

export const toImage = (i: ImageRow) => ({
  id: i.id,
  url: i.url,
  alt: i.alt,
  caption: i.caption,
  width: i.width,
  height: i.height,
  sortOrder: i.sort_order,
  uploaded: Boolean(i.storage_key),
})

export function toProjectDetail(r: ProjectRow, images: ImageRow[]) {
  return {
    ...toProjectSummary(r),
    description: r.description,
    concept: r.concept,
    materials: r.materials,
    images: images.map(toImage),
  }
}

export function toAdminProject(r: ProjectRow) {
  return {
    ...toProjectSummary(r),
    status: r.status,
    sortOrder: r.sort_order,
    imageCount: r.image_count ?? 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export interface ServiceRow {
  id: number
  slug: string
  name: string
  summary: string
  description: string
  deliverables: string[]
  image_url: string | null
  is_active: boolean
  sort_order: number
}

export const toService = (s: ServiceRow) => ({
  id: s.id,
  slug: s.slug,
  name: s.name,
  summary: s.summary,
  description: s.description,
  deliverables: s.deliverables,
  image: s.image_url,
  isActive: s.is_active,
  sortOrder: s.sort_order,
})

export interface TestimonialRow {
  id: number
  quote: string
  author: string
  context: string
  project_id: number | null
  project_slug: string | null
  is_sample: boolean
  is_published: boolean
  sort_order: number
}

export const toTestimonial = (t: TestimonialRow) => ({
  id: t.id,
  quote: t.quote,
  author: t.author,
  context: t.context,
  projectId: t.project_id,
  projectSlug: t.project_slug,
  isSample: t.is_sample,
  isPublished: t.is_published,
  sortOrder: t.sort_order,
})
