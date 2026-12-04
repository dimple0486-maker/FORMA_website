import { queryOptions, useMutation, useQuery } from '@tanstack/react-query'
import { api } from './api'
import type {
  Category,
  EnquiryBrief,
  EnquiryInput,
  EnquiryReceipt,
  ProjectDetail,
  ProjectSummary,
  PublicConfig,
  Recommendations,
  Service,
  Testimonial,
} from './types'

const STALE = 5 * 60 * 1000

export const queryKeys = {
  categories: ['categories'] as const,
  projects: (category?: string, featured?: boolean) => ['projects', { category, featured }] as const,
  project: (slug: string) => ['project', slug] as const,
  services: ['services'] as const,
  testimonials: ['testimonials'] as const,
  config: ['config'] as const,
}

/**
 * Query definitions shared by the browser hooks and the build-time prerenderer
 * (src/entry-server.tsx), so prefetched data hydrates under exactly the same keys.
 */
export const q = {
  categories: () => queryOptions({ queryKey: queryKeys.categories, queryFn: () => api.get<Category[]>('/categories'), staleTime: STALE }),
  projects: (opts: { category?: string; featured?: boolean } = {}) => {
    const params = new URLSearchParams()
    if (opts.category) params.set('category', opts.category)
    if (opts.featured) params.set('featured', 'true')
    const qs = params.toString()
    return queryOptions({
      queryKey: queryKeys.projects(opts.category, opts.featured),
      queryFn: () => api.get<ProjectSummary[]>(`/projects${qs ? `?${qs}` : ''}`),
      staleTime: STALE,
    })
  },
  project: (slug: string) =>
    queryOptions({
      queryKey: queryKeys.project(slug),
      queryFn: () => api.get<ProjectDetail>(`/projects/${encodeURIComponent(slug)}`),
      staleTime: STALE,
      retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
    }),
  services: () => queryOptions({ queryKey: queryKeys.services, queryFn: () => api.get<Service[]>('/services'), staleTime: STALE }),
  testimonials: () => queryOptions({ queryKey: queryKeys.testimonials, queryFn: () => api.get<Testimonial[]>('/testimonials'), staleTime: STALE }),
  config: () => queryOptions({ queryKey: queryKeys.config, queryFn: () => api.get<PublicConfig>('/config/public'), staleTime: 30 * 60 * 1000, retry: 1 }),
}

export function useCategories() {
  return useQuery(q.categories())
}

export function useProjects(opts: { category?: string; featured?: boolean } = {}) {
  return useQuery({ ...q.projects(opts), placeholderData: (prev) => prev })
}

export function useProject(slug: string | undefined) {
  return useQuery({ ...q.project(slug ?? ''), enabled: Boolean(slug) })
}

export function useServices() {
  return useQuery(q.services())
}

export function useTestimonials() {
  return useQuery(q.testimonials())
}

export function usePublicConfig() {
  return useQuery(q.config())
}

export function useRecommendations(brief: EnquiryBrief | null) {
  const qs = brief ? new URLSearchParams({ style: brief.style, budget: brief.budget, propertyType: brief.propertyType, size: String(brief.size) }).toString() : ''
  return useQuery({
    queryKey: ['recommendations', qs],
    queryFn: () => api.get<Recommendations>(`/recommendations?${qs}`),
    enabled: Boolean(brief),
    staleTime: STALE,
    retry: false,
  })
}

export function useSubmitEnquiry() {
  return useMutation({
    mutationFn: (input: EnquiryInput) => api.post<EnquiryReceipt>('/enquiries', input as unknown as Record<string, unknown>),
  })
}
