import { Router } from 'express'
import { z } from 'zod'
import { query } from '../../db/pool.js'
import { parse } from '../../lib/validate.js'
import { requireRole } from '../../middleware/auth.js'
import { eventLimiter } from '../../middleware/security.js'
import { callIntelligence, intelligenceStatus } from '../../services/intelligence.js'
import { env } from '../../config/env.js'

// ── Admin overview (live operational counts straight from PostgreSQL) ──────
export const adminDashboardRouter = Router()

adminDashboardRouter.get('/overview', async (_req, res) => {
  const [counts, byStatus, recent, emailStatus, intelligence] = await Promise.all([
    query<{ total: number; pending: number; new_week: number; completed: number; high_priority: number; consultations: number; published_projects: number; draft_projects: number; services: number }>(
      `SELECT
         (SELECT count(*) FROM enquiries)::int AS total,
         (SELECT count(*) FROM enquiries WHERE status IN ('new', 'contacted', 'consultation_scheduled'))::int AS pending,
         (SELECT count(*) FROM enquiries WHERE created_at > now() - interval '7 days')::int AS new_week,
         (SELECT count(*) FROM enquiries WHERE status = 'completed')::int AS completed,
         (SELECT count(*) FROM enquiries WHERE priority = 'high' AND status NOT IN ('completed', 'rejected'))::int AS high_priority,
         (SELECT count(*) FROM enquiries WHERE consultation_requested AND status = 'new')::int AS consultations,
         (SELECT count(*) FROM projects WHERE status = 'published')::int AS published_projects,
         (SELECT count(*) FROM projects WHERE status = 'draft')::int AS draft_projects,
         (SELECT count(*) FROM services WHERE is_active)::int AS services`,
    ),
    query<{ status: string; n: number }>(`SELECT status, count(*)::int AS n FROM enquiries GROUP BY status`),
    query(
      `SELECT id, reference, full_name AS "fullName", project_location AS "projectLocation", property_type AS "propertyType",
              budget_range AS "budgetRange", status, priority, lead_score AS "leadScore", created_at AS "createdAt"
       FROM enquiries ORDER BY created_at DESC LIMIT 6`,
    ),
    query<{ status: string; n: number }>(`SELECT status, count(*)::int AS n FROM email_log WHERE created_at > now() - interval '30 days' GROUP BY status`),
    intelligenceStatus(),
  ])
  const c = counts.rows[0]
  res.setHeader('Cache-Control', 'no-store')
  res.json({
    data: {
      enquiries: {
        total: c.total, pending: c.pending, newThisWeek: c.new_week, completed: c.completed,
        highPriority: c.high_priority, consultationsRequested: c.consultations,
        byStatus: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.n])),
      },
      projects: { published: c.published_projects, drafts: c.draft_projects },
      services: { active: c.services },
      recentEnquiries: recent.rows,
      integrations: {
        email: env.smtpConfigured ? 'configured' : 'not_configured',
        emailLast30Days: Object.fromEntries(emailStatus.rows.map((r) => [r.status, r.n])),
        intelligence,
        whatsapp: env.WHATSAPP_NUMBER ? 'configured' : 'not_configured',
      },
    },
  })
})

// ── Analytics & reporting: delegated to the Python intelligence service ────
const range = z.object({ days: z.coerce.number().int().min(7).max(730).default(90) })

for (const report of ['summary', 'funnel', 'budgets', 'trends', 'leads', 'traffic'] as const) {
  adminDashboardRouter.get(`/analytics/${report}`, requireRole('admin'), async (req, res) => {
    const { days } = parse(range, req.query)
    const data = await callIntelligence(`/v1/analytics/${report}`, { query: { days: String(days) }, timeoutMs: 8000 })
    res.setHeader('Cache-Control', 'no-store')
    res.json({ data })
  })
}

adminDashboardRouter.get('/insights/recommendations', requireRole('editor'), async (req, res) => {
  const q = parse(z.object({ style: z.string().max(80).optional(), budget: z.string().max(20).optional(), propertyType: z.string().max(80).optional() }), req.query)
  const data = await callIntelligence('/v1/recommendations/projects', { query: { style: q.style, budget: q.budget, property_type: q.propertyType } })
  res.json({ data })
})

// ── Public: first-party, cookie-less analytics events ──────────────────────
export const publicAnalyticsRouter = Router()

const eventSchema = z.object({
  type: z.enum(['page_view', 'project_view', 'cta_click', 'enquiry_started', 'whatsapp_click', 'filter_used']),
  path: z.string().max(300).regex(/^\//).optional(),
  entityType: z.string().max(40).regex(/^[a-z_]+$/).optional(),
  entityId: z.string().max(80).optional(),
  sessionId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/).optional(),
  referrer: z.string().max(500).optional(),
  label: z.string().max(80).optional(),
})

publicAnalyticsRouter.post('/analytics/events', eventLimiter, async (req, res) => {
  const e = parse(eventSchema, req.body)
  const ua = req.get('user-agent') ?? ''
  if (/bot|crawl|spider|headless|lighthouse/i.test(ua)) return res.status(204).end()
  const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop'
  let referrer: string | null = null
  if (e.referrer) {
    try {
      const host = new URL(e.referrer).host
      referrer = env.corsOrigins.some((o) => o.includes(host)) ? null : host
    } catch {
      referrer = null
    }
  }
  await query(
    `INSERT INTO analytics_events (event_type, path, entity_type, entity_id, session_id, referrer, device, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [e.type, e.path ?? null, e.entityType ?? null, e.entityId ?? null, e.sessionId ?? null, referrer, device, JSON.stringify(e.label ? { label: e.label } : {})],
  )
  res.status(204).end()
})
