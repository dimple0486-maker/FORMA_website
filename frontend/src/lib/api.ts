/**
 * Thin fetch wrapper for the FORMA Node API.
 * All requests go to same-origin `/api` (proxied in dev, reverse-proxied in prod),
 * so no secrets or backend hosts are ever embedded in the frontend bundle.
 */

/**
 * In the browser the API is same-origin (`/api`). During build-time prerendering
 * (Node, no window) the prerender script sets an absolute origin.
 */
const BROWSER_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api'
const base = () =>
  typeof window === 'undefined' ? `${(globalThis as { __FORMA_API_ORIGIN__?: string }).__FORMA_API_ORIGIN__ ?? 'http://localhost:4000'}/api` : BROWSER_BASE

export interface FieldErrors {
  [field: string]: string[] | undefined
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: FieldErrors

  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

type Json = Record<string, unknown> | unknown[]

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: Json | FormData
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = opts
  const isForm = body instanceof FormData
  let res: Response
  try {
    res = await fetch(`${base()}${path}`, {
      credentials: 'include',
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'We could not reach the studio server. Please check your connection and try again.')
  }

  if (res.status === 204) return undefined as T
  const payload = (await res.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string; fields?: FieldErrors } }
    | null

  if (!res.ok) {
    const err = payload?.error
    throw new ApiError(
      res.status,
      err?.code ?? 'HTTP_ERROR',
      err?.message ?? 'Something went wrong. Please try again.',
      err?.fields,
    )
  }
  // Respect an explicit `data: null` (e.g. no session) instead of falling back to the wrapper.
  return (payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload) as T
}

export const api = {
  get: <T>(path: string, init?: RequestOptions) => apiRequest<T>(path, { ...init, method: 'GET' }),
  post: <T>(path: string, body?: Json | FormData, init?: RequestOptions) =>
    apiRequest<T>(path, { ...init, method: 'POST', body }),
  patch: <T>(path: string, body?: Json | FormData, init?: RequestOptions) =>
    apiRequest<T>(path, { ...init, method: 'PATCH', body }),
  put: <T>(path: string, body?: Json | FormData, init?: RequestOptions) =>
    apiRequest<T>(path, { ...init, method: 'PUT', body }),
  delete: <T>(path: string, init?: RequestOptions) => apiRequest<T>(path, { ...init, method: 'DELETE' }),
}
