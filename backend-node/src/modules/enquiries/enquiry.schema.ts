import { z } from 'zod'

/** Server-side mirror of frontend/src/components/contact/enquirySchema.ts — the authority. */
export const PROPERTY_TYPES = [
  'Apartment', 'Independent House', 'Villa', 'Penthouse', 'Office / Workspace', 'Retail / Showroom',
  'Hospitality (Hotel, Restaurant, Café)', 'Other',
] as const
export const INTERIOR_STYLES = ['Warm Minimalist', 'Contemporary', 'Japandi', 'Modern Classic', 'Industrial', 'Wabi-sabi', 'Not sure yet — guide me'] as const
export const BUDGET_RANGES = ['below_5l', '5_10l', '10_20l', '20_40l', '40_75l', '75l_plus'] as const
export const TIMELINES = ['immediately', '1_3_months', '3_6_months', '6_plus_months', 'exploring'] as const
export const ENQUIRY_STATUSES = ['new', 'contacted', 'consultation_scheduled', 'in_progress', 'completed', 'rejected'] as const

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/)
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()

export const createEnquirySchema = z.object({
  fullName: z.string({ error: 'Please enter your full name.' }).transform(clean).pipe(z.string().min(2, { error: 'Please enter your full name.' }).max(120)),
  email: z.string({ error: 'Please enter a valid email address.' }).transform((s) => clean(s).toLowerCase()).pipe(z.email({ error: 'Please enter a valid email address.' }).max(254)),
  phone: z.string({ error: 'Please enter a valid phone number.' }).transform(clean).pipe(z.string().regex(/^\+?[0-9][0-9\s-]{7,16}$/, { error: 'Please enter a valid phone number.' })),
  projectLocation: z.string({ error: 'Please tell us where the project is.' }).transform(clean).pipe(z.string().min(2, { error: 'Please tell us where the project is.' }).max(160)),
  propertyType: z.enum(PROPERTY_TYPES, { error: 'Please choose a property type.' }),
  propertySizeSqft: z.coerce.number({ error: 'Please enter the approximate size in sq ft.' }).int().min(50).max(500000),
  preferredStyle: z.enum(INTERIOR_STYLES, { error: 'Please choose a style.' }),
  budgetRange: z.enum(BUDGET_RANGES, { error: 'Please choose an estimated budget.' }),
  timeline: z.enum(TIMELINES, { error: 'Please choose a timeline.' }),
  description: z.string().transform(clean).pipe(z.string().max(3000)).optional().transform((s) => (s ? s : undefined)),
  serviceSlug: slug.optional(),
  referenceProjectSlug: slug.optional(),
  consultationRequested: z.boolean().default(false),
  consent: z.literal(true, { error: 'Please agree so we can contact you about your project.' }),
  website: z.string().max(0, { error: 'Submission rejected.' }).optional(), // honeypot
})
export type CreateEnquiryInput = z.output<typeof createEnquirySchema>

export const listEnquiriesQuery = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  priority: z.enum(['high', 'medium', 'low']).optional(),
  budget: z.enum(BUDGET_RANGES).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'score']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

export const updateEnquirySchema = z
  .object({
    status: z.enum(ENQUIRY_STATUSES).optional(),
    note: z.string().trim().max(1000).optional(),
    internalNotes: z.string().max(5000).nullable().optional(),
    assignedTo: z.number().int().positive().nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'Nothing to update.' })
