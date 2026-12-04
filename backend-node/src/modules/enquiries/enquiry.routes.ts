import { Router } from 'express'
import { query, withTransaction } from '../../db/pool.js'
import { AppError, badRequest, forbidden, notFound } from '../../lib/errors.js'
import { idParam, parse } from '../../lib/validate.js'
import { hasRole, requireRole } from '../../middleware/auth.js'
import { enquiryLimiter } from '../../middleware/security.js'
import { scoreEnquiry } from '../../services/intelligence.js'
import { createEnquirySchema, listEnquiriesQuery, updateEnquirySchema } from './enquiry.schema.js'
import { createEnquiry, runEnquiryFollowUps } from './enquiry.service.js'

// ── Public ───────────────────────────────────────────────────────────────────
export const publicEnquiryRouter = Router()

publicEnquiryRouter.post('/enquiries', enquiryLimiter, async (req, res) => {
  const body = req.body as Record<string, unknown> | undefined
  if (body && typeof body.website === 'string' && body.website.length > 0) {
    throw new AppError(422, 'REJECTED', 'Your enquiry could not be accepted. Please contact the studio directly.')
  }
  const input = parse(createEnquirySchema, body)
  const receipt = await createEnquiry(input, { ip: req.ip, userAgent: req.get('user-agent') })
  if (!receipt.duplicate) runEnquiryFollowUps(receipt.id)
  res.status(receipt.duplicate ? 200 : 201).json({
    data: { reference: receipt.reference, fullName: receipt.fullName, email: receipt.email, createdAt: receipt.createdAt },
  })
})

// ── Admin (mounted under /api/admin, requireAuth applied by parent) ────────
export const adminEnquiryRouter = Router()

const LIST_COLUMNS = `e.id, e.reference, e.full_name AS "fullName", e.email, e.phone, e.project_location AS "projectLocation",
  e.property_type AS "propertyType", e.property_size_sqft AS "propertySizeSqft", e.preferred_style AS "preferredStyle",
  e.budget_range AS "budgetRange", e.timeline, e.status, e.consultation_requested AS "consultationRequested",
  e.category, e.budget_tier AS "budgetTier", e.lead_score AS "leadScore", e.priority, e.created_at AS "createdAt",
  e.updated_at AS "updatedAt", s.name AS "serviceName"`

adminEnquiryRouter.get('/enquiries', async (req, res) => {
  const q = parse(listEnquiriesQuery, req.query)
  const where: string[] = []
  const params: unknown[] = []
  const add = (sql: string, v: unknown) => {
    params.push(v)
    where.push(sql.replace('?', `$${params.length}`))
  }
  if (q.status) add('e.status = ?', q.status)
  if (q.priority) add('e.priority = ?', q.priority)
  if (q.budget) add('e.budget_range = ?', q.budget)
  if (q.q) {
    params.push(`%${q.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`)
    const p = `$${params.length}`
    where.push(`(e.full_name ILIKE ${p} OR e.email ILIKE ${p} OR e.reference ILIKE ${p} OR e.project_location ILIKE ${p} OR e.phone ILIKE ${p})`)
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const order = q.sort === 'oldest' ? 'e.created_at ASC' : q.sort === 'score' ? 'e.lead_score DESC NULLS LAST, e.created_at DESC' : 'e.created_at DESC'

  const total = await query<{ n: number }>(`SELECT count(*)::int AS n FROM enquiries e ${whereSql}`, params)
  params.push(q.pageSize, (q.page - 1) * q.pageSize)
  const { rows } = await query(
    `SELECT ${LIST_COLUMNS} FROM enquiries e LEFT JOIN services s ON s.id = e.service_id ${whereSql}
     ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  )
  res.json({ data: rows, meta: { page: q.page, pageSize: q.pageSize, total: total.rows[0].n, pages: Math.max(1, Math.ceil(total.rows[0].n / q.pageSize)) } })
})

adminEnquiryRouter.get('/enquiries/:id', async (req, res) => {
  const id = idParam(req.params.id)
  const { rows } = await query(
    `SELECT ${LIST_COLUMNS}, e.description, e.insights, e.scored_at AS "scoredAt", e.internal_notes AS "internalNotes",
            e.assigned_to AS "assignedTo", u.name AS "assignedToName", e.source, e.user_agent AS "userAgent",
            s.slug AS "serviceSlug", p.slug AS "referenceProjectSlug", p.title AS "referenceProjectTitle"
     FROM enquiries e
     LEFT JOIN services s ON s.id = e.service_id
     LEFT JOIN projects p ON p.id = e.reference_project_id
     LEFT JOIN users u ON u.id = e.assigned_to
     WHERE e.id = $1`,
    [id],
  )
  if (!rows[0]) throw notFound('Enquiry')
  const [history, emails] = await Promise.all([
    query(
      `SELECT h.id, h.from_status AS "fromStatus", h.to_status AS "toStatus", h.note, h.created_at AS "createdAt", u.name AS "changedBy"
       FROM enquiry_status_history h LEFT JOIN users u ON u.id = h.changed_by WHERE h.enquiry_id = $1 ORDER BY h.created_at, h.id`,
      [id],
    ),
    query(
      `SELECT id, kind, recipient, subject, status, detail, created_at AS "createdAt" FROM email_log WHERE enquiry_id = $1 ORDER BY id`,
      [id],
    ),
  ])
  res.json({ data: { ...rows[0], history: history.rows, emails: emails.rows } })
})

adminEnquiryRouter.patch('/enquiries/:id', async (req, res) => {
  const id = idParam(req.params.id)
  const input = parse(updateEnquirySchema, req.body)
  // Editors can read enquiries; changing them requires admin.
  if (!hasRole(req.user, 'admin')) throw forbidden('Only administrators can update enquiries.')
  if (input.note && !input.status) throw badRequest('A note can only be added with a status change.', { note: ['Choose a new status to add a note.'] })

  await withTransaction(async (db) => {
    const cur = await db.query<{ status: string }>('SELECT status FROM enquiries WHERE id = $1 FOR UPDATE', [id])
    if (!cur.rows[0]) throw notFound('Enquiry')
    const sets: string[] = []
    const params: unknown[] = [id]
    const set = (col: string, v: unknown) => {
      params.push(v)
      sets.push(`${col} = $${params.length}`)
    }
    if (input.status && input.status !== cur.rows[0].status) set('status', input.status)
    if (input.internalNotes !== undefined) set('internal_notes', input.internalNotes)
    if (input.assignedTo !== undefined) {
      if (input.assignedTo !== null) {
        const u = await db.query('SELECT 1 FROM users WHERE id = $1 AND is_active', [input.assignedTo])
        if (!u.rowCount) throw badRequest('That team member does not exist.', { assignedTo: ['Unknown user.'] })
      }
      set('assigned_to', input.assignedTo)
    }
    if (sets.length) await db.query(`UPDATE enquiries SET ${sets.join(', ')} WHERE id = $1`, params)
    if (input.status && input.status !== cur.rows[0].status) {
      await db.query('INSERT INTO enquiry_status_history (enquiry_id, from_status, to_status, note, changed_by) VALUES ($1, $2, $3, $4, $5)', [
        id, cur.rows[0].status, input.status, input.note ?? null, req.user!.id,
      ])
    }
  })
  res.json({ data: { id, ok: true } })
})

adminEnquiryRouter.post('/enquiries/:id/rescore', requireRole('admin'), async (req, res) => {
  const id = idParam(req.params.id)
  const exists = await query('SELECT 1 FROM enquiries WHERE id = $1', [id])
  if (!exists.rowCount) throw notFound('Enquiry')
  const ok = await scoreEnquiry(id)
  if (!ok) throw new AppError(503, 'INTELLIGENCE_UNAVAILABLE', 'The intelligence service is unavailable. The enquiry will be scored automatically when it is back.')
  res.json({ data: { id, scored: true } })
})

/** CSV export of enquiries (admins). Values are escaped and formula-injection safe. */
adminEnquiryRouter.get('/enquiries.csv', requireRole('admin'), async (_req, res) => {
  const { rows } = await query<Record<string, unknown>>(`SELECT ${LIST_COLUMNS} FROM enquiries e LEFT JOIN services s ON s.id = e.service_id ORDER BY e.created_at DESC`)
  const cols = ['reference', 'createdAt', 'status', 'priority', 'leadScore', 'fullName', 'email', 'phone', 'projectLocation', 'propertyType', 'propertySizeSqft', 'preferredStyle', 'budgetRange', 'timeline', 'serviceName', 'consultationRequested']
  const cell = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString() : v === null || v === undefined ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return `"${s.replace(/"/g, '""')}"`
  }
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n')
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="forma-enquiries-${new Date().toISOString().slice(0, 10)}.csv"`)
  res.send(`﻿${csv}`)
})
