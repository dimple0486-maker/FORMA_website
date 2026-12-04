import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { Router } from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import { env } from './config/env.js'
import { pool } from './db/pool.js'
import { logger } from './lib/logger.js'
import { requireAuth } from './middleware/auth.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { apiLimiter, originGuard } from './middleware/security.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { adminContentRouter } from './modules/content/content.admin.routes.js'
import { publicContentRouter } from './modules/content/public.routes.js'
import { adminDashboardRouter, publicAnalyticsRouter } from './modules/dashboard/dashboard.routes.js'
import { adminEnquiryRouter, publicEnquiryRouter } from './modules/enquiries/enquiry.routes.js'
import { adminPortfolioRouter } from './modules/portfolio/portfolio.admin.routes.js'
import { publicRecommendationsRouter } from './modules/recommendations/recommendations.routes.js'
import { adminUsersRouter } from './modules/users/users.routes.js'
import { frontendRouter, seoRouter } from './modules/site/site.routes.js'
import { mediaRouter } from './modules/site/media.routes.js'
import { UPLOAD_ROOT } from './services/storage.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  if (env.TRUST_PROXY !== undefined) app.set('trust proxy', env.TRUST_PROXY)

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], imgSrc: ["'self'"], frameAncestors: ["'none'"], upgradeInsecureRequests: env.cookieSecure ? [] : null },
      },
      hsts: env.cookieSecure ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  )
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || env.corsOrigins.includes(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      maxAge: 600,
    }),
  )
  if (!env.isTest) {
    app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }))
  }
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  // Uploaded images: immutable, random filenames.
  app.use('/uploads', express.static(UPLOAD_ROOT, { immutable: true, maxAge: '365d', index: false, dotfiles: 'deny' }))

  const api = Router()
  api.use(apiLimiter)
  api.use(originGuard)

  api.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1')
      res.json({ status: 'ok', database: 'ok' })
    } catch {
      res.status(503).json({ status: 'degraded', database: 'unreachable' })
    }
  })

  api.use(publicContentRouter)
  api.use(publicEnquiryRouter)
  api.use(publicAnalyticsRouter)
  api.use(publicRecommendationsRouter)
  api.use('/auth', authRouter)

  const admin = Router()
  admin.use(requireAuth)
  admin.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })
  admin.use(adminDashboardRouter)
  admin.use(adminEnquiryRouter)
  admin.use(adminPortfolioRouter)
  admin.use(adminContentRouter)
  admin.use(adminUsersRouter)
  api.use('/admin', admin)

  app.use('/api', api)
  app.use(mediaRouter)
  app.use(seoRouter)
  const site = frontendRouter()
  if (site) app.use(site)
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
