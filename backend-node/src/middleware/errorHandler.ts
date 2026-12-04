import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { AppError } from '../lib/errors.js'
import { logger } from '../lib/logger.js'

interface PgError extends Error {
  code?: string
  constraint?: string
  detail?: string
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } })
}

/** Central error handler: client-safe messages, full details only in server logs. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, fields: err.fields } })
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 10 MB or smaller.'
      : err.code === 'LIMIT_FILE_COUNT' ? 'Please upload at most 12 images at a time.'
      : 'The upload could not be processed.'
    return res.status(400).json({ error: { code: 'UPLOAD_ERROR', message } })
  }

  // Body parser errors (malformed JSON, payload too large)
  const e = err as { type?: string; status?: number }
  if (e?.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body.' } })
  if (e?.type === 'entity.too.large') return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Request body is too large.' } })

  const pg = err as PgError
  if (pg?.code === '23505') {
    const field = pg.constraint?.includes('slug') ? 'slug' : pg.constraint?.includes('email') ? 'email' : '_'
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'That value is already in use.', fields: { [field]: ['Already in use.'] } } })
  }
  if (pg?.code === '23503') return res.status(400).json({ error: { code: 'INVALID_REFERENCE', message: 'A referenced record does not exist or is still in use.' } })
  if (pg?.code === '23514' || pg?.code === '22P02' || pg?.code === '22001') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'One or more values are invalid.' } })
  }

  logger.error({ err, method: req.method, path: req.path }, 'Unhandled error')
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' } })
}
