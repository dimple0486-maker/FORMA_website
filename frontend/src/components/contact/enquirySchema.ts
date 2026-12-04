import { z } from 'zod'
import { BUDGET_RANGES, INTERIOR_STYLES, PROPERTY_TYPES, TIMELINES } from '../../lib/types'

// No `eval`/`new Function` (keeps the strict Content-Security-Policy clean).
z.config({ jitless: true })

/**
 * Client-side validation. The Node API re-validates with an equivalent schema
 * (backend-node/src/modules/enquiries/enquiry.schema.ts) — never trust the client.
 */
export const enquirySchema = z.object({
  fullName: z.string().trim().min(2, { error: 'Please enter your full name.' }).max(120),
  email: z.string().trim().pipe(z.email({ error: 'Please enter a valid email address.' })),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{7,16}$/, { error: 'Please enter a valid phone number, e.g. +91 98765 43210.' }),
  projectLocation: z.string().trim().min(2, { error: 'Please tell us where the project is.' }).max(160),
  propertyType: z.enum(PROPERTY_TYPES, { error: 'Please choose a property type.' }),
  propertySizeSqft: z.coerce
    .number({ error: 'Please enter the approximate size in sq ft.' })
    .int({ error: 'Please enter a whole number.' })
    .min(50, { error: 'Size should be at least 50 sq ft.' })
    .max(500000, { error: 'Please check the size — that seems too large.' }),
  preferredStyle: z.enum(INTERIOR_STYLES, { error: 'Please choose a style (or “Not sure yet”).' }),
  budgetRange: z.enum(BUDGET_RANGES.map((b) => b.value) as [string, ...string[]], { error: 'Please choose an estimated budget.' }),
  timeline: z.enum(TIMELINES.map((t) => t.value) as [string, ...string[]], { error: 'Please choose a timeline.' }),
  description: z.string().trim().max(3000, { error: 'Please keep this under 3,000 characters.' }).optional(),
  serviceSlug: z.string().optional(),
  referenceProjectSlug: z.string().optional(),
  consultationRequested: z.boolean(),
  consent: z.literal(true, { error: 'Please agree so we can contact you about your project.' }),
  website: z.string().max(0).optional(),
})

export type EnquiryForm = z.input<typeof enquirySchema>
export type EnquiryField = keyof EnquiryForm
