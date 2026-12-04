import { createHash } from 'node:crypto'
import { env } from '../../config/env.js'
import { query, withTransaction } from '../../db/pool.js'
import { logger } from '../../lib/logger.js'
import { scoreEnquiry } from '../../services/intelligence.js'
import { sendEnquiryEmails, type EnquiryEmailData } from '../../services/mailer.js'
import type { CreateEnquiryInput } from './enquiry.schema.js'

export const hashIp = (ip: string | undefined) => (ip ? createHash('sha256').update(env.ipHashSalt + ip).digest('hex').slice(0, 32) : null)

export interface EnquiryReceipt {
  id: number
  reference: string
  fullName: string
  email: string
  createdAt: string
  duplicate: boolean
}

/**
 * Persists an enquiry and its initial status-history row in one transaction.
 * A resubmission of the same details by the same email within 10 minutes
 * (double-click, flaky network) returns the original reference instead of
 * creating a duplicate.
 */
export async function createEnquiry(input: CreateEnquiryInput, meta: { ip?: string; userAgent?: string }): Promise<EnquiryReceipt> {
  const dup = await query<{ id: number; reference: string; full_name: string; email: string; created_at: Date }>(
    `SELECT id, reference, full_name, email, created_at FROM enquiries
     WHERE lower(email) = $1 AND phone = $2 AND budget_range = $3 AND property_size_sqft = $4
       AND created_at > now() - interval '10 minutes'
     ORDER BY id DESC LIMIT 1`,
    [input.email, input.phone, input.budgetRange, input.propertySizeSqft],
  )
  if (dup.rows[0]) {
    const d = dup.rows[0]
    return { id: d.id, reference: d.reference, fullName: d.full_name, email: d.email, createdAt: d.created_at.toISOString(), duplicate: true }
  }

  const row = await withTransaction(async (db) => {
    const r = await db.query<{ id: number; reference: string; created_at: Date }>(
      `INSERT INTO enquiries (full_name, email, phone, project_location, property_type, property_size_sqft, preferred_style,
                              budget_range, timeline, description, service_id, reference_project_id, consultation_requested,
                              ip_hash, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
               (SELECT id FROM services WHERE slug = $11), (SELECT id FROM projects WHERE slug = $12), $13, $14, $15)
       RETURNING id, reference, created_at`,
      [
        input.fullName, input.email, input.phone, input.projectLocation, input.propertyType, input.propertySizeSqft,
        input.preferredStyle, input.budgetRange, input.timeline, input.description ?? null, input.serviceSlug ?? null,
        input.referenceProjectSlug ?? null, input.consultationRequested, hashIp(meta.ip), meta.userAgent?.slice(0, 300) ?? null,
      ],
    )
    await db.query(`INSERT INTO enquiry_status_history (enquiry_id, from_status, to_status, note) VALUES ($1, NULL, 'new', 'Submitted via website')`, [r.rows[0].id])
    await db.query(`INSERT INTO analytics_events (event_type, path, entity_type, entity_id) VALUES ('enquiry_submitted', '/contact', 'enquiry', $1)`, [String(r.rows[0].id)])
    return r.rows[0]
  })

  return { id: row.id, reference: row.reference, fullName: input.fullName, email: input.email, createdAt: row.created_at.toISOString(), duplicate: false }
}

/** Post-commit work that must never block or fail the client's submission. */
export function runEnquiryFollowUps(id: number) {
  setImmediate(async () => {
    try {
      const scored = await scoreEnquiry(id)
      if (!scored) logger.info({ id }, 'Enquiry saved unscored; retry loop will score it when the intelligence service is available')
    } catch (err) {
      logger.warn({ err, id }, 'Enquiry scoring failed')
    }
    try {
      const { rows } = await query<EnquiryEmailData>(
        `SELECT id, reference, full_name, email, phone, project_location, property_type, property_size_sqft, preferred_style,
                budget_range, timeline, description, consultation_requested FROM enquiries WHERE id = $1`,
        [id],
      )
      if (rows[0]) await sendEnquiryEmails(rows[0])
    } catch (err) {
      logger.warn({ err, id }, 'Enquiry email notifications failed')
    }
  })
}
