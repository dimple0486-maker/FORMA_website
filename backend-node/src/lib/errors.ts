/** Operational error with an HTTP status and a stable, client-safe code. */
export class AppError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: Record<string, string[]>

  constructor(status: number, code: string, message: string, fields?: Record<string, string[]>) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export const badRequest = (message: string, fields?: Record<string, string[]>) => new AppError(400, 'VALIDATION_ERROR', message, fields)
export const unauthorized = (message = 'Please sign in to continue.') => new AppError(401, 'UNAUTHORIZED', message)
export const forbidden = (message = 'You do not have permission to do that.') => new AppError(403, 'FORBIDDEN', message)
export const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found.`)
export const conflict = (message: string, fields?: Record<string, string[]>) => new AppError(409, 'CONFLICT', message, fields)
