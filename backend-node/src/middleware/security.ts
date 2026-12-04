import type { NextFunction, Request, Response } from 'express'
import { rateLimit, type Options } from 'express-rate-limit'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'

/**
 * CSRF defence for cookie-authenticated, state-changing requests:
 * the browser-supplied Origin (or Referer) must be one of our allowed origins.
 * (Session cookies are also SameSite=Strict.)
 */
export function originGuard(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const origin = req.headers.origin ?? (req.headers.referer ? new URL(req.headers.referer).origin : undefined)
  // Non-browser clients (no Origin/Referer, e.g. curl with a Bearer token) are allowed;
  // browsers always send Origin on cross-site POST/PATCH/DELETE.
  if (!origin) return next()
  if (env.corsOrigins.includes(origin)) return next()
  next(new AppError(403, 'BAD_ORIGIN', 'Request origin not allowed.'))
}

const limiter = (opts: Partial<Options> & { message: string }) =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.isTest,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: opts.message } })
    },
    ...opts,
  })

export const apiLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 600, message: 'Too many requests. Please slow down.' })
export const loginLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
})
export const enquiryLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: 'You have sent several enquiries recently. Please wait a while, or contact us directly by phone or email.',
})
export const eventLimiter = limiter({ windowMs: 60 * 1000, limit: 120, message: 'Too many events.' })
export const uploadLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 120, message: 'Too many uploads. Please wait a moment.' })
