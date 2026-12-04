import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { unlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import multer from 'multer'
import sharp, { type Metadata } from 'sharp'
import { env } from '../config/env.js'
import { badRequest } from '../lib/errors.js'
import { logger } from '../lib/logger.js'

export const UPLOAD_ROOT = resolve(process.cwd(), env.UPLOAD_DIR)
mkdirSync(join(UPLOAD_ROOT, 'projects'), { recursive: true })
mkdirSync(join(UPLOAD_ROOT, 'services'), { recursive: true })

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'heif'])

/** In-memory multer: files never touch disk until validated and re-encoded. */
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 12, fields: 20 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) return cb(badRequest(`“${file.originalname}” is not a JPEG, PNG, WebP or AVIF image.`))
    cb(null, true)
  },
})

export interface StoredImage {
  url: string
  storageKey: string
  width: number
  height: number
}

/**
 * Validates real image content (not just the declared MIME type), strips
 * metadata (EXIF/GPS), normalises orientation, resizes and re-encodes to WebP
 * under a random filename.
 */
export async function storeImage(buffer: Buffer, folder: 'projects' | 'services', originalName = 'image'): Promise<StoredImage> {
  let meta: Metadata
  try {
    meta = await sharp(buffer, { limitInputPixels: 50_000_000 }).metadata()
  } catch {
    throw badRequest(`“${originalName}” could not be read as an image.`)
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw badRequest(`“${originalName}” is not a supported image format.`)
  if (!meta.width || !meta.height || meta.width < 400 || meta.height < 300) {
    throw badRequest(`“${originalName}” is too small — images should be at least 400 × 300 pixels.`)
  }

  const key = `${folder}/${randomUUID()}.webp`
  const out = await sharp(buffer, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(join(UPLOAD_ROOT, key))

  return { url: `/uploads/${key}`, storageKey: key, width: out.width, height: out.height }
}

export async function removeStoredImage(storageKey: string | null | undefined) {
  if (!storageKey || !/^(projects|services)\/[0-9a-f-]{36}\.webp$/.test(storageKey)) return
  await unlink(join(UPLOAD_ROOT, storageKey)).catch((err) => logger.warn({ err, storageKey }, 'Could not delete stored image'))
}
