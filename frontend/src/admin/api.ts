import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../lib/api'
import type { ImageAsset, ProjectDetail, ProjectSummary, Service, Testimonial } from '../lib/types'

// ── Types ───────────────────────────────────────────────────────────────────
export type Role = 'owner' | 'admin' | 'editor'
export interface Me {
  id: number
  email: string
  name: string
  role: Role
}

export const ENQUIRY_STATUSES = ['new', 'contacted', 'consultation_scheduled', 'in_progress', 'completed', 'rejected'] as const
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number]
export type Priority = 'high' | 'medium' | 'low'

export interface EnquiryListItem {
  id: number
  reference: string
  fullName: string
  email: string
  phone: string
  projectLocation: string
  propertyType: string
  propertySizeSqft: number
  preferredStyle: string
  budgetRange: string
  timeline: string
  status: EnquiryStatus
  consultationRequested: boolean
  category: string | null
  budgetTier: string | null
  leadScore: number | null
  priority: Priority | null
  serviceName: string | null
  createdAt: string
  updatedAt: string
}

export interface EnquiryDetail extends EnquiryListItem {
  description: string | null
  insights: Record<string, unknown> | null
  scoredAt: string | null
  internalNotes: string | null
  assignedTo: number | null
  assignedToName: string | null
  source: string
  userAgent: string | null
  serviceSlug: string | null
  referenceProjectSlug: string | null
  referenceProjectTitle: string | null
  history: { id: number; fromStatus: string | null; toStatus: string; note: string | null; createdAt: string; changedBy: string | null }[]
  emails: { id: number; kind: string; recipient: string; subject: string; status: 'sent' | 'skipped' | 'failed'; detail: string | null; createdAt: string }[]
}

export interface Paged<T> {
  data: T[]
  meta: { page: number; pageSize: number; total: number; pages: number }
}

export interface Overview {
  enquiries: { total: number; pending: number; newThisWeek: number; completed: number; highPriority: number; consultationsRequested: number; byStatus: Partial<Record<EnquiryStatus, number>> }
  projects: { published: number; drafts: number }
  services: { active: number }
  recentEnquiries: Pick<EnquiryListItem, 'id' | 'reference' | 'fullName' | 'projectLocation' | 'propertyType' | 'budgetRange' | 'status' | 'priority' | 'leadScore' | 'createdAt'>[]
  integrations: { email: string; emailLast30Days: Record<string, number>; intelligence: string; whatsapp: string }
}

export interface AdminProject extends ProjectSummary {
  status: 'draft' | 'published'
  sortOrder: number
  imageCount: number
  updatedAt: string
}
export interface AdminProjectDetail extends ProjectDetail {
  status: 'draft' | 'published'
  sortOrder: number
  images: (ImageAsset & { uploaded?: boolean; width?: number | null; height?: number | null })[]
}
export interface AdminService extends Service {
  isActive: boolean
}
export interface AdminTestimonial extends Testimonial {
  projectId: number | null
  isPublished: boolean
  sortOrder: number
}
export interface AdminCategory {
  id: number
  slug: string
  name: string
  sortOrder: number
  projectCount: number
}
export interface StaffUser {
  id: number
  email: string
  name: string
  role: Role
  isActive: boolean
  lastLoginAt: string | null
  createdAt: string
}

/** Paged responses keep `meta`, so fetch raw rather than via api.get (which unwraps `data`). */
async function getPaged<T>(path: string): Promise<Paged<T>> {
  const res = await fetch(`/api${path}`, { credentials: 'include', headers: { Accept: 'application/json' } })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, body?.error?.code ?? 'HTTP_ERROR', body?.error?.message ?? 'Request failed')
  return body as Paged<T>
}

// ── Auth ────────────────────────────────────────────────────────────────────
export function useMe() {
  return useQuery({
    queryKey: ['admin', 'me'],
    queryFn: () => api.get<Me | null>('/auth/session'),
    retry: false,
    staleTime: 60_000,
  })
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { email: string; password: string }) => api.post<Me>('/auth/login', b),
    onSuccess: (me) => qc.setQueryData(['admin', 'me'], me),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout'),
    onSettled: () => {
      qc.removeQueries({ queryKey: ['admin'] })
    },
  })
}

export function useChangePassword() {
  return useMutation({ mutationFn: (b: { currentPassword: string; newPassword: string }) => api.post('/auth/password', b) })
}

// ── Dashboard ───────────────────────────────────────────────────────────────
export function useOverview(enabled = true) {
  return useQuery({ queryKey: ['admin', 'overview'], queryFn: () => api.get<Overview>('/admin/overview'), refetchInterval: 60_000, enabled })
}

export function useAnalytics<T>(report: string, days: number) {
  return useQuery({
    queryKey: ['admin', 'analytics', report, days],
    queryFn: () => api.get<T>(`/admin/analytics/${report}?days=${days}`),
    retry: false,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
}

// ── Enquiries ───────────────────────────────────────────────────────────────
export interface EnquiryFilters {
  status?: string
  priority?: string
  budget?: string
  q?: string
  sort?: string
  page?: number
}

export function useEnquiries(f: EnquiryFilters) {
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString()
  return useQuery({
    queryKey: ['admin', 'enquiries', qs],
    queryFn: () => getPaged<EnquiryListItem>(`/admin/enquiries${qs ? `?${qs}` : ''}`),
    placeholderData: keepPreviousData,
  })
}

export function useEnquiry(id: number) {
  return useQuery({ queryKey: ['admin', 'enquiry', id], queryFn: () => api.get<EnquiryDetail>(`/admin/enquiries/${id}`), enabled: id > 0 })
}

export function useUpdateEnquiry(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { status?: EnquiryStatus; note?: string; internalNotes?: string | null; assignedTo?: number | null }) => api.patch(`/admin/enquiries/${id}`, b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'enquiry', id] })
      qc.invalidateQueries({ queryKey: ['admin', 'enquiries'] })
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] })
    },
  })
}

export function useRescore(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post(`/admin/enquiries/${id}/rescore`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'enquiry', id] }),
  })
}

// ── Portfolio ───────────────────────────────────────────────────────────────
export function useAdminProjects() {
  return useQuery({ queryKey: ['admin', 'projects'], queryFn: () => api.get<AdminProject[]>('/admin/projects') })
}
export function useAdminProject(id: number | null) {
  return useQuery({ queryKey: ['admin', 'project', id], queryFn: () => api.get<AdminProjectDetail>(`/admin/projects/${id}`), enabled: Boolean(id) })
}
export function useAdminCategories() {
  return useQuery({ queryKey: ['admin', 'categories'], queryFn: () => api.get<AdminCategory[]>('/admin/categories') })
}

function useInvalidatePortfolio() {
  const qc = useQueryClient()
  return (id?: number) => {
    qc.invalidateQueries({ queryKey: ['admin', 'projects'] })
    if (id) qc.invalidateQueries({ queryKey: ['admin', 'project', id] })
    qc.invalidateQueries({ queryKey: ['admin', 'overview'] })
    qc.invalidateQueries({ queryKey: ['projects'] })
    qc.invalidateQueries({ queryKey: ['project'] })
  }
}

export type ProjectInput = {
  title: string
  slug?: string
  categorySlug: string
  location: string
  year: number
  areaSqft: number | null
  summary: string
  description: string
  concept: string
  materials: string[]
  featured: boolean
  isSample: boolean
  status: 'draft' | 'published'
  sortOrder: number
}

export function useSaveProject(id: number | null) {
  const invalidate = useInvalidatePortfolio()
  return useMutation({
    mutationFn: (b: Partial<ProjectInput>) => (id ? api.patch<AdminProjectDetail>(`/admin/projects/${id}`, b) : api.post<AdminProjectDetail>('/admin/projects', b)),
    onSuccess: (p) => invalidate(p.id),
  })
}

export function useDeleteProject() {
  const invalidate = useInvalidatePortfolio()
  return useMutation({ mutationFn: (id: number) => api.delete(`/admin/projects/${id}`), onSuccess: () => invalidate() })
}

export function useProjectImages(projectId: number) {
  const invalidate = useInvalidatePortfolio()
  const done = { onSuccess: () => invalidate(projectId) }
  return {
    upload: useMutation({
      mutationFn: (files: File[]) => {
        const fd = new FormData()
        files.forEach((f) => fd.append('images', f))
        return api.post<ImageAsset[]>(`/admin/projects/${projectId}/images`, fd)
      },
      ...done,
    }),
    addUrl: useMutation({ mutationFn: (b: { url: string; alt: string }) => api.post(`/admin/projects/${projectId}/images/url`, b), ...done }),
    update: useMutation({ mutationFn: (b: { id: number; alt?: string; caption?: string | null }) => api.patch(`/admin/projects/${projectId}/images/${b.id}`, { alt: b.alt, caption: b.caption }), ...done }),
    reorder: useMutation({ mutationFn: (ids: number[]) => api.put(`/admin/projects/${projectId}/images/order`, { ids }), ...done }),
    remove: useMutation({ mutationFn: (imageId: number) => api.delete(`/admin/projects/${projectId}/images/${imageId}`), ...done }),
  }
}

// ── Services & testimonials ─────────────────────────────────────────────────
export function useAdminServices() {
  return useQuery({ queryKey: ['admin', 'services'], queryFn: () => api.get<AdminService[]>('/admin/services') })
}
export function useServiceMutations() {
  const qc = useQueryClient()
  const inv = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'services'] })
    qc.invalidateQueries({ queryKey: ['services'] })
  }
  return {
    save: useMutation({
      mutationFn: ({ id, ...b }: Partial<AdminService> & { id?: number }) => (id ? api.patch<AdminService>(`/admin/services/${id}`, b) : api.post<AdminService>('/admin/services', b)),
      onSuccess: inv,
    }),
    upload: useMutation({
      mutationFn: ({ id, file }: { id: number; file: File }) => {
        const fd = new FormData()
        fd.append('image', file)
        return api.post<AdminService>(`/admin/services/${id}/image`, fd)
      },
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: (id: number) => api.delete(`/admin/services/${id}`), onSuccess: inv }),
  }
}

export function useAdminTestimonials() {
  return useQuery({ queryKey: ['admin', 'testimonials'], queryFn: () => api.get<AdminTestimonial[]>('/admin/testimonials') })
}
export function useTestimonialMutations() {
  const qc = useQueryClient()
  const inv = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'testimonials'] })
    qc.invalidateQueries({ queryKey: ['testimonials'] })
  }
  return {
    save: useMutation({
      mutationFn: ({ id, ...b }: Partial<AdminTestimonial> & { id?: number }) => (id ? api.patch(`/admin/testimonials/${id}`, b) : api.post('/admin/testimonials', b)),
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: (id: number) => api.delete(`/admin/testimonials/${id}`), onSuccess: inv }),
  }
}

// ── Users ───────────────────────────────────────────────────────────────────
export function useUsers(enabled: boolean) {
  return useQuery({ queryKey: ['admin', 'users'], queryFn: () => api.get<StaffUser[]>('/admin/users'), enabled })
}
export function useUserMutations() {
  const qc = useQueryClient()
  const inv = () => qc.invalidateQueries({ queryKey: ['admin', 'users'] })
  return {
    create: useMutation({ mutationFn: (b: { email: string; name: string; role: Role; password: string }) => api.post('/admin/users', b), onSuccess: inv }),
    update: useMutation({ mutationFn: ({ id, ...b }: { id: number; role?: Role; isActive?: boolean }) => api.patch(`/admin/users/${id}`, b), onSuccess: inv }),
  }
}
