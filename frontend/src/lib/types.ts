/** API contract types — keep in sync with docs/api.md and the Node backend. */

export interface ImageAsset {
  id: number
  url: string
  alt: string
  caption?: string | null
  sortOrder?: number
}

export interface Category {
  slug: string
  name: string
  sortOrder: number
}

export interface ProjectSummary {
  id: number
  slug: string
  title: string
  category: Pick<Category, 'slug' | 'name'>
  location: string
  year: number
  areaSqft: number | null
  summary: string
  featured: boolean
  /** Sample / concept-study content, not a completed client commission. */
  isSample: boolean
  coverImage: ImageAsset | null
}

export interface ProjectDetail extends ProjectSummary {
  description: string
  concept: string
  materials: string[]
  images: ImageAsset[]
  next?: ProjectSummary | null
}

export interface Service {
  id: number
  slug: string
  name: string
  summary: string
  description: string
  deliverables: string[]
  image: string | null
  sortOrder: number
}

export interface Testimonial {
  id: number
  quote: string
  author: string
  context: string
  projectSlug?: string | null
  isSample: boolean
}

export interface PublicConfig {
  whatsappNumber: string | null
  email: string | null
  phone: string | null
}

export const PROPERTY_TYPES = [
  'Apartment',
  'Independent House',
  'Villa',
  'Penthouse',
  'Office / Workspace',
  'Retail / Showroom',
  'Hospitality (Hotel, Restaurant, Café)',
  'Other',
] as const

export const INTERIOR_STYLES = [
  'Warm Minimalist',
  'Contemporary',
  'Japandi',
  'Modern Classic',
  'Industrial',
  'Wabi-sabi',
  'Not sure yet — guide me',
] as const

export const BUDGET_RANGES = [
  { value: 'below_5l', label: 'Below ₹5 Lakhs' },
  { value: '5_10l', label: '₹5–10 Lakhs' },
  { value: '10_20l', label: '₹10–20 Lakhs' },
  { value: '20_40l', label: '₹20–40 Lakhs' },
  { value: '40_75l', label: '₹40–75 Lakhs' },
  { value: '75l_plus', label: '₹75 Lakhs+' },
] as const

export const TIMELINES = [
  { value: 'immediately', label: 'Immediately' },
  { value: '1_3_months', label: 'Within 1–3 months' },
  { value: '3_6_months', label: 'Within 3–6 months' },
  { value: '6_plus_months', label: '6 months or later' },
  { value: 'exploring', label: 'Just exploring' },
] as const

export type BudgetRange = (typeof BUDGET_RANGES)[number]['value']
export type Timeline = (typeof TIMELINES)[number]['value']

export interface EnquiryInput {
  fullName: string
  email: string
  phone: string
  projectLocation: string
  propertyType: string
  propertySizeSqft: number
  preferredStyle: string
  budgetRange: BudgetRange
  timeline: Timeline
  description?: string
  serviceSlug?: string
  referenceProjectSlug?: string
  consultationRequested: boolean
  consent: true
  /** Honeypot — must stay empty. */
  website?: string
}

export interface Recommendations {
  available: boolean
  styles: { style: string; description: string; materials: string[]; reason: string }[]
  projects: { slug: string; title: string; category: string; location: string; year: number; coverImage: { url: string; alt: string } | null; reason: string }[]
}

export interface EnquiryBrief {
  style: string
  budget: string
  propertyType: string
  size: number
}

export interface EnquiryReceipt {
  reference: string
  fullName: string
  email: string
  createdAt: string
}
