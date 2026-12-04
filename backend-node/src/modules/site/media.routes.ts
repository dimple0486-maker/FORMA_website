import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { Router } from 'express'
import sharp from 'sharp'
import { AppError, badRequest } from '../../lib/errors.js'
import { logger } from '../../lib/logger.js'
import { UPLOAD_ROOT } from '../../services/storage.js'

/**
 * Same-origin image delivery for library photography (Pexels).
 *
 * GET /media/px/:id/:width.webp → fetched once from the Pexels CDN, converted to
 * WebP at an allowed width, cached on disk and served immutable. Visitors never
 * contact a third party (no third-party cookies, consistent formats), and the
 * site keeps working if the CDN is slow. Only numeric Pexels ids and a fixed
 * width list are accepted, so this cannot be used as an open proxy.
 */
export const mediaRouter = Router()

export const MEDIA_WIDTHS = [480, 768, 1080, 1440, 1920, 2560] as const
const CACHE_DIR = join(UPLOAD_ROOT, 'cache', 'px')
mkdirSync(CACHE_DIR, { recursive: true })

const inflight = new Map<string, Promise<void>>()

async function fetchAndCache(id: string, width: number, file: string) {
  const src = `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`
  const res = await fetch(src, { signal: AbortSignal.timeout(15_000), headers: { Accept: 'image/*' } })
  if (res.status === 404) throw new AppError(404, 'NOT_FOUND', 'Image not found.')
  if (!res.ok) throw new AppError(502, 'UPSTREAM_ERROR', 'Image source unavailable.')
  const len = Number(res.headers.get('content-length') ?? 0)
  if (len > 15 * 1024 * 1024) throw new AppError(502, 'UPSTREAM_ERROR', 'Image too large.')
  const buf = Buffer.from(await res.arrayBuffer())
  await sharp(buf, { limitInputPixels: 60_000_000 })
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 78, effort: 4 })
    .toFile(file)
}

mediaRouter.get('/media/px/:id/:file', async (req, res) => {
  const id = req.params.id
  const m = /^(\d{2,5})\.webp$/.exec(req.params.file)
  const width = m ? Number(m[1]) : NaN
  if (!/^\d{3,10}$/.test(id) || !(MEDIA_WIDTHS as readonly number[]).includes(width)) throw badRequest('Invalid image request.')

  const file = join(CACHE_DIR, `${id}-${width}.webp`)
  if (!existsSync(file)) {
    const key = `${id}-${width}`
    let p = inflight.get(key)
    if (!p) {
      p = fetchAndCache(id, width, file).finally(() => inflight.delete(key))
      inflight.set(key, p)
    }
    try {
      await p
    } catch (err) {
      if (!(err instanceof AppError)) logger.warn({ err, id, width }, 'Media fetch failed')
      throw err instanceof AppError ? err : new AppError(502, 'UPSTREAM_ERROR', 'Image source unavailable.')
    }
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
  res.type('image/webp').sendFile(file)
})
