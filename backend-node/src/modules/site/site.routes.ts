import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import express, { Router, type Request, type Response } from 'express'
import helmet from 'helmet'
import { env } from '../../config/env.js'
import { query } from '../../db/pool.js'

/** robots.txt + sitemap.xml (always available, also proxied by Vite in development). */
export const seoRouter = Router()

seoRouter.get('/robots.txt', (_req, res) => {
  res.type('text/plain').setHeader('Cache-Control', 'public, max-age=3600')
  res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${env.PUBLIC_SITE_URL.replace(/\/$/, '')}/sitemap.xml\n`)
})

seoRouter.get('/sitemap.xml', async (_req, res) => {
  const site = env.PUBLIC_SITE_URL.replace(/\/$/, '')
  const { rows } = await query<{ slug: string; updated_at: Date }>(`SELECT slug, updated_at FROM projects WHERE status = 'published' ORDER BY sort_order, id`)
  const staticPages = ['/', '/about', '/portfolio', '/services', '/process', '/contact']
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const urls = [
    ...staticPages.map((p) => `<url><loc>${esc(site + p)}</loc><changefreq>${p === '/' || p === '/portfolio' ? 'weekly' : 'monthly'}</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`),
    ...rows.map((r) => `<url><loc>${esc(`${site}/portfolio/${r.slug}`)}</loc><lastmod>${r.updated_at.toISOString().slice(0, 10)}</lastmod><priority>0.7</priority></url>`),
  ]
  res.type('application/xml').setHeader('Cache-Control', 'public, max-age=3600')
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
})

/**
 * Production single-origin mode: when FRONTEND_DIST points at the built SPA,
 * Node serves it alongside /api so cookies stay first-party and no CORS is needed.
 */
export function frontendRouter(): Router | null {
  if (!env.FRONTEND_DIST) return null
  const dist = resolve(process.cwd(), env.FRONTEND_DIST)
  const indexHtml = resolve(dist, 'index.html')
  if (!existsSync(indexHtml)) throw new Error(`FRONTEND_DIST is set but ${indexHtml} does not exist. Run \`npm --prefix frontend run build\`.`)

  const r = Router()
  // Content Security Policy for the website (stricter than the API default).
  r.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"], // animation libraries set inline style attributes
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
          // Only behind HTTPS; on plain-http setups it would break asset loading.
          upgradeInsecureRequests: env.cookieSecure ? [] : null,
        },
      },
      hsts: env.cookieSecure ? { maxAge: 31536000, includeSubDomains: true } : false,
      crossOriginEmbedderPolicy: false,
    }),
  )
  // Hashed build assets are immutable; everything else revalidates.
  r.use('/assets', express.static(resolve(dist, 'assets'), { immutable: true, maxAge: '365d', index: false }))
  // redirect: false — "/about" must not bounce to "/about/"; prerendered folders are served below.
  r.use(express.static(dist, { index: false, redirect: false, maxAge: '1h' }))

  // Prerendered pages: dist/<route>/index.html (built by frontend/scripts/prerender.mjs).
  // Anything else (e.g. a project published after the last build) gets the SPA shell
  // and renders client-side. Route names are validated, so no path traversal is possible.
  const shellHtml = existsSync(resolve(dist, '_shell.html')) ? resolve(dist, '_shell.html') : indexHtml
  r.get(/^(?!\/api\/|\/uploads\/|\/media\/).*/, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-cache')
    const route = req.path.replace(/\/+$/, '')
    if (route === '') return res.sendFile(indexHtml)
    if (/^(\/[a-z0-9-]+){1,3}$/.test(route)) {
      const file = resolve(dist, `.${route}`, 'index.html')
      if (file.startsWith(dist) && existsSync(file)) return res.sendFile(file)
    }
    res.sendFile(shellHtml)
  })
  return r
}
