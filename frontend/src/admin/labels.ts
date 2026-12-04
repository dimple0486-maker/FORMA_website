import { BUDGET_RANGES, TIMELINES } from '../lib/types'
import type { EnquiryStatus, Priority, Role } from './api'

export const STATUS_LABEL: Record<EnquiryStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  consultation_scheduled: 'Consultation Scheduled',
  in_progress: 'In Progress',
  completed: 'Completed',
  rejected: 'Rejected',
}

export const STATUS_STYLE: Record<EnquiryStatus, string> = {
  new: 'bg-charcoal text-ivory',
  contacted: 'bg-stone text-charcoal',
  consultation_scheduled: 'bg-olive text-ivory',
  in_progress: 'bg-taupe text-charcoal',
  completed: 'border border-olive text-olive',
  rejected: 'border border-ink-muted/50 text-ink-muted line-through decoration-1',
}

export const PRIORITY_STYLE: Record<Priority, string> = {
  high: 'text-danger',
  medium: 'text-olive',
  low: 'text-ink-muted',
}

export const ROLE_LABEL: Record<Role, string> = { owner: 'Owner', admin: 'Administrator', editor: 'Editor' }

export const budgetLabel = (v: string) => BUDGET_RANGES.find((b) => b.value === v)?.label ?? v
export const timelineLabel = (v: string) => TIMELINES.find((t) => t.value === v)?.label ?? v

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const fmtDate = (s: string) => dateFmt.format(new Date(s))
export const fmtDateTime = (s: string) => dateTimeFmt.format(new Date(s))

export function timeAgo(s: string) {
  const diff = (Date.now() - new Date(s).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`
  return fmtDate(s)
}
