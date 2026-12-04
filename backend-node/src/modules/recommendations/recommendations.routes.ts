import { Router } from 'express'
import { z } from 'zod'
import { logger } from '../../lib/logger.js'
import { parse } from '../../lib/validate.js'
import { BUDGET_RANGES, INTERIOR_STYLES, PROPERTY_TYPES } from '../enquiries/enquiry.schema.js'
import { callIntelligence } from '../../services/intelligence.js'

/**
 * Public, read-only recommendations for a visitor's brief (shown after an
 * enquiry is submitted). Backed by the Python service; degrades to an empty
 * result — never an error page — if that service is unavailable.
 */
export const publicRecommendationsRouter = Router()

const q = z.object({
  style: z.enum(INTERIOR_STYLES).optional(),
  budget: z.enum(BUDGET_RANGES).optional(),
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  size: z.coerce.number().int().min(50).max(500000).optional(),
})

interface PyRecs {
  styles: { style: string; description: string; palette: string[]; materials: string[]; reason: string }[]
  projects: { slug: string; title: string; category: string; location: string; year: number; cover_url: string | null; cover_alt: string | null; reason: string }[]
}

publicRecommendationsRouter.get('/recommendations', async (req, res) => {
  const input = parse(q, req.query)
  res.setHeader('Cache-Control', 'private, max-age=300')
  try {
    const data = await callIntelligence<PyRecs>('/v1/recommendations/projects', {
      query: { style: input.style, budget: input.budget, property_type: input.propertyType, size_sqft: input.size ? String(input.size) : undefined, limit: '3' },
      timeoutMs: 2500,
    })
    res.json({
      data: {
        available: true,
        styles: data.styles.map((s) => ({ style: s.style, description: s.description, materials: s.materials, reason: s.reason })),
        projects: data.projects.map((p) => ({
          slug: p.slug, title: p.title, category: p.category, location: p.location, year: p.year,
          coverImage: p.cover_url ? { url: p.cover_url, alt: p.cover_alt ?? p.title } : null, reason: p.reason,
        })),
      },
    })
  } catch (err) {
    logger.info({ err: (err as Error).message }, 'Recommendations unavailable; returning empty result')
    res.json({ data: { available: false, styles: [], projects: [] } })
  }
})
