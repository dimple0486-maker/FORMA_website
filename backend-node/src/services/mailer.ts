import nodemailer, { type Transporter } from 'nodemailer'
import { env } from '../config/env.js'
import { query } from '../db/pool.js'
import { logger } from '../lib/logger.js'

/**
 * Email notifications for new enquiries.
 * When SMTP is not configured, nothing is sent — each would-be email is
 * recorded in email_log with status 'skipped' so the admin can see it.
 */
let transport: Transporter | null = null
if (env.smtpConfigured) {
  transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  })
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export const BUDGET_LABELS: Record<string, string> = {
  below_5l: 'Below ₹5 Lakhs',
  '5_10l': '₹5–10 Lakhs',
  '10_20l': '₹10–20 Lakhs',
  '20_40l': '₹20–40 Lakhs',
  '40_75l': '₹40–75 Lakhs',
  '75l_plus': '₹75 Lakhs+',
}
export const TIMELINE_LABELS: Record<string, string> = {
  immediately: 'Immediately',
  '1_3_months': 'Within 1–3 months',
  '3_6_months': 'Within 3–6 months',
  '6_plus_months': '6 months or later',
  exploring: 'Just exploring',
}

export interface EnquiryEmailData {
  id: number
  reference: string
  full_name: string
  email: string
  phone: string
  project_location: string
  property_type: string
  property_size_sqft: number
  preferred_style: string
  budget_range: string
  timeline: string
  description: string | null
  consultation_requested: boolean
}

async function send(kind: 'studio_notification' | 'client_acknowledgement', enquiryId: number, to: string, subject: string, html: string, text: string) {
  let status: 'sent' | 'skipped' | 'failed' = 'skipped'
  let detail: string | null = 'SMTP not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS).'
  if (transport) {
    try {
      const info = await transport.sendMail({ from: env.SMTP_FROM, to, subject, html, text })
      status = 'sent'
      detail = info.messageId ?? null
    } catch (err) {
      status = 'failed'
      detail = (err as Error).message.slice(0, 500)
      logger.warn({ err, kind, enquiryId }, 'Email send failed')
    }
  }
  await query('INSERT INTO email_log (enquiry_id, kind, recipient, subject, status, detail) VALUES ($1, $2, $3, $4, $5, $6)', [
    enquiryId, kind, to, subject, status, detail,
  ])
  return status
}

export async function sendEnquiryEmails(e: EnquiryEmailData) {
  const rows: [string, string][] = [
    ['Reference', e.reference],
    ['Name', e.full_name],
    ['Email', e.email],
    ['Phone', e.phone],
    ['Location', e.project_location],
    ['Property', `${e.property_type} · ${e.property_size_sqft.toLocaleString('en-IN')} sq ft`],
    ['Style', e.preferred_style],
    ['Budget', BUDGET_LABELS[e.budget_range] ?? e.budget_range],
    ['Timeline', TIMELINE_LABELS[e.timeline] ?? e.timeline],
    ['Consultation requested', e.consultation_requested ? 'Yes' : 'No'],
  ]
  const table = rows.map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#6b675f">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`).join('')
  const adminUrl = `${env.PUBLIC_SITE_URL}/admin/enquiries/${e.id}`
  const studioTo = env.NOTIFY_EMAIL ?? env.STUDIO_EMAIL

  const results: string[] = []
  if (studioTo) {
    results.push(
      await send(
        'studio_notification',
        e.id,
        studioTo,
        `New enquiry ${e.reference} — ${e.full_name} (${BUDGET_LABELS[e.budget_range] ?? e.budget_range})`,
        `<div style="font-family:Arial,sans-serif;color:#242421"><h2 style="font-weight:400">New project enquiry</h2><table>${table}</table>
         ${e.description ? `<p style="white-space:pre-wrap;margin-top:16px">${esc(e.description)}</p>` : ''}
         <p><a href="${esc(adminUrl)}">Open in the FORMA dashboard</a></p></div>`,
        `New project enquiry\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${e.description ?? ''}\n\n${adminUrl}`,
      ),
    )
  }
  results.push(
    await send(
      'client_acknowledgement',
      e.id,
      e.email,
      `We’ve received your enquiry — ${e.reference}`,
      `<div style="font-family:Georgia,serif;color:#242421;max-width:560px"><p>Dear ${esc(e.full_name.split(' ')[0])},</p>
       <p>Thank you for telling us about your space. A FORMA designer will be in touch within one working day.</p>
       <p>Your enquiry reference is <strong>${esc(e.reference)}</strong>.</p><p>Warmly,<br/>FORMA — Interior Studio</p></div>`,
      `Dear ${e.full_name.split(' ')[0]},\n\nThank you for telling us about your space. A FORMA designer will be in touch within one working day.\n\nYour enquiry reference is ${e.reference}.\n\nFORMA — Interior Studio`,
    ),
  )
  return results
}
