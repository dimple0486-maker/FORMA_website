import { z } from 'zod'

/**
 * All configuration comes from environment variables, validated at startup.
 * The process refuses to boot with missing or weak secrets.
 */
const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v)
const optionalString = z.preprocess(emptyToUndefined, z.string().optional())

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().startsWith('postgres', { error: 'DATABASE_URL must be a postgres:// connection string' }),
  DATABASE_SSL: z.preprocess(emptyToUndefined, z.enum(['true', 'false']).optional()),

  JWT_SECRET: z.string().min(32, { error: 'JWT_SECRET must be at least 32 characters' }),
  JWT_EXPIRES_IN: z.string().default('8h'),

  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  PUBLIC_SITE_URL: z.url().default('http://localhost:5173'),
  TRUST_PROXY: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).optional()),

  INTELLIGENCE_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  INTELLIGENCE_SERVICE_KEY: optionalString,

  STUDIO_EMAIL: optionalString,
  STUDIO_PHONE: optionalString,
  WHATSAPP_NUMBER: optionalString,
  NOTIFY_EMAIL: optionalString,

  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  SMTP_FROM: z.string().default('FORMA Interior Studio <no-reply@formastudio.in>'),

  UPLOAD_DIR: z.string().default('uploads'),
  /** Path to the built frontend (frontend/dist). When set, Node serves the website too. */
  FRONTEND_DIST: optionalString,
  /** Override the Secure cookie flag (defaults to true in production). Only set false for local http testing. */
  COOKIE_SECURE: z.preprocess(emptyToUndefined, z.enum(['true', 'false']).optional()),
  IP_HASH_SALT: optionalString,
})

// On Render, the service's public URL is provided as RENDER_EXTERNAL_URL; use it as the
// site URL / allowed origin unless they are set explicitly (e.g. once a custom domain is added).
const source: Record<string, string | undefined> = { ...process.env }
const platformUrl = source.RENDER_EXTERNAL_URL?.trim()
if (platformUrl) {
  if (!source.PUBLIC_SITE_URL?.trim()) source.PUBLIC_SITE_URL = platformUrl
  if (!source.CORS_ORIGINS?.trim()) source.CORS_ORIGINS = platformUrl
}

const parsed = schema.safeParse(source)
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  • ${i.path.join('.')}: ${i.message}`).join('\n')
  // eslint-disable-next-line no-console
  console.error(`\nInvalid environment configuration:\n${issues}\n\nCopy backend-node/.env.example to .env and fill in the values.\n`)
  process.exit(1)
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  smtpConfigured: Boolean(parsed.data.SMTP_HOST),
  cookieSecure: parsed.data.COOKIE_SECURE ? parsed.data.COOKIE_SECURE === 'true' : parsed.data.NODE_ENV === 'production',
  ipHashSalt: parsed.data.IP_HASH_SALT ?? parsed.data.JWT_SECRET.slice(0, 16),
}
export type Env = typeof env
