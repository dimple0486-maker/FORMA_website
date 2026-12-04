import type { z } from 'zod'
import { badRequest } from './errors.js'

/** Parses input with a Zod schema, throwing a 400 with per-field messages on failure. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const res = schema.safeParse(data)
  if (res.success) return res.data
  const fields: Record<string, string[]> = {}
  for (const issue of res.error.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_'
    ;(fields[key] ??= []).push(issue.message)
  }
  throw badRequest('Please check the highlighted fields.', fields)
}

/** Positive integer route param (e.g. /:id). */
export function idParam(value: unknown): number {
  const n = Number(value)
  if (!Number.isInteger(n) || n <= 0 || n > 2_147_483_647) throw badRequest('Invalid id.')
  return n
}

export const slugify = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
