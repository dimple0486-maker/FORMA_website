import { env } from '../config/env.js'
import { query } from '../db/pool.js'
import { AppError } from '../lib/errors.js'
import { logger } from '../lib/logger.js'

/**
 * HTTP client for the Python intelligence service (backend-python).
 * Contract: docs/intelligence-api.md. The service is internal-only and
 * authenticated with a shared key (X-Service-Key).
 *
 * Failure policy: enquiries are ALWAYS saved first. If the service is down,
 * scoring is retried by a background loop — nothing is lost or faked.
 */

export const intelligenceConfigured = () => Boolean(env.INTELLIGENCE_URL && env.INTELLIGENCE_SERVICE_KEY)

/** Quick liveness probe for the dashboard ('online' | 'offline' | 'not_configured'). */
export async function intelligenceStatus(): Promise<'online' | 'offline' | 'not_configured'> {
  if (!intelligenceConfigured()) return 'not_configured'
  try {
    const res = await fetch(new URL('/health', env.INTELLIGENCE_URL), { signal: AbortSignal.timeout(1200) })
    return res.ok ? 'online' : 'offline'
  } catch {
    return 'offline'
  }
}

export async function callIntelligence<T>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number; query?: Record<string, string | undefined> } = {}): Promise<T> {
  if (!intelligenceConfigured()) throw new AppError(503, 'INTELLIGENCE_UNAVAILABLE', 'The analytics service is not configured.')
  const url = new URL(path, env.INTELLIGENCE_URL)
  for (const [k, v] of Object.entries(init.query ?? {})) if (v !== undefined && v !== '') url.searchParams.set(k, v)
  let res: Response
  try {
    res = await fetch(url, {
      method: init.method ?? 'GET',
      headers: {
        'X-Service-Key': env.INTELLIGENCE_SERVICE_KEY!,
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(init.timeoutMs ?? 4000),
    })
  } catch (err) {
    logger.warn({ err: (err as Error).message, path }, 'Intelligence service unreachable')
    throw new AppError(503, 'INTELLIGENCE_UNAVAILABLE', 'The analytics service is currently unavailable. Please try again shortly.')
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    logger.warn({ status: res.status, body: body.slice(0, 300), path }, 'Intelligence service error')
    throw new AppError(502, 'INTELLIGENCE_ERROR', 'The analytics service returned an error.')
  }
  return (await res.json()) as T
}

export interface EnquiryScore {
  category: string
  budget_tier: string
  lead_score: number
  priority: 'high' | 'medium' | 'low'
  insights: Record<string, unknown>
}

interface ScorableEnquiry {
  id: number
  property_type: string
  property_size_sqft: number
  preferred_style: string
  budget_range: string
  timeline: string
  description: string | null
  consultation_requested: boolean
  project_location: string
  service_slug: string | null
}

const SCORABLE_SQL = `
  SELECT e.id, e.property_type, e.property_size_sqft, e.preferred_style, e.budget_range, e.timeline,
         e.description, e.consultation_requested, e.project_location, s.slug AS service_slug
  FROM enquiries e LEFT JOIN services s ON s.id = e.service_id`

/** Scores one enquiry and stores the result. Returns false if the service is unavailable. */
export async function scoreEnquiry(id: number): Promise<boolean> {
  if (!intelligenceConfigured()) return false
  const { rows } = await query<ScorableEnquiry>(`${SCORABLE_SQL} WHERE e.id = $1`, [id])
  const e = rows[0]
  if (!e) return false
  try {
    const score = await callIntelligence<EnquiryScore>('/v1/enquiries/score', { method: 'POST', body: e })
    await query(
      `UPDATE enquiries SET category = $2, budget_tier = $3, lead_score = $4, priority = $5, insights = $6, scored_at = now() WHERE id = $1`,
      [id, score.category, score.budget_tier, Math.round(score.lead_score), score.priority, JSON.stringify(score.insights ?? {})],
    )
    return true
  } catch {
    return false
  }
}

/** Background loop: scores any enquiries saved while the service was down. */
export function startScoringRetryLoop(intervalMs = 2 * 60 * 1000) {
  if (!intelligenceConfigured() || env.isTest) return () => undefined
  const tick = async () => {
    try {
      const { rows } = await query<{ id: number }>(`SELECT id FROM enquiries WHERE scored_at IS NULL ORDER BY id LIMIT 25`)
      for (const r of rows) {
        const ok = await scoreEnquiry(r.id)
        if (!ok) break // service still down — try again next tick
      }
    } catch (err) {
      logger.warn({ err }, 'Scoring retry loop failed')
    }
  }
  const timer = setInterval(tick, intervalMs)
  timer.unref()
  setTimeout(tick, 5000).unref()
  return () => clearInterval(timer)
}
