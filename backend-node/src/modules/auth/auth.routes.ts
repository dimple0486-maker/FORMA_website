import { Router } from 'express'
import { z } from 'zod'
import { query } from '../../db/pool.js'
import { AppError, badRequest, unauthorized } from '../../lib/errors.js'
import { logger } from '../../lib/logger.js'
import { DUMMY_HASH, hashPassword, passwordProblems, verifyPassword } from '../../lib/password.js'
import { parse } from '../../lib/validate.js'
import { optionalAuth, requireAuth, SESSION_COOKIE, sessionCookieOptions, signSession } from '../../middleware/auth.js'
import { loginLimiter } from '../../middleware/security.js'

export const authRouter = Router()

const MAX_FAILED = 5
const LOCK_MINUTES = 15

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: 'Enter your email address.' })),
  password: z.string().min(1, { error: 'Enter your password.' }).max(200),
})

interface UserRow {
  id: number
  email: string
  name: string
  role: 'owner' | 'admin' | 'editor'
  password_hash: string
  is_active: boolean
  failed_logins: number
  locked_until: Date | null
}

authRouter.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = parse(loginSchema, req.body)
  const { rows } = await query<UserRow>('SELECT id, email, name, role, password_hash, is_active, failed_logins, locked_until FROM users WHERE email = $1', [email])
  const user = rows[0]

  // Always run bcrypt so response time does not reveal whether the email exists.
  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH)
  const invalid = unauthorized('Incorrect email or password.')

  if (!user || !user.is_active) throw invalid
  if (user.locked_until && user.locked_until > new Date()) {
    throw new AppError(423, 'ACCOUNT_LOCKED', `Too many failed attempts. Try again after ${user.locked_until.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}.`)
  }
  if (!ok) {
    const failed = user.failed_logins + 1
    const lock = failed >= MAX_FAILED
    await query(
      `UPDATE users SET failed_logins = $2, locked_until = CASE WHEN $3 THEN now() + make_interval(mins => $4) ELSE NULL END WHERE id = $1`,
      [user.id, lock ? 0 : failed, lock, LOCK_MINUTES],
    )
    logger.warn({ userId: user.id, failed }, 'Failed admin login')
    throw invalid
  }

  await query('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [user.id])
  res.cookie(SESSION_COOKIE, signSession(user), sessionCookieOptions())
  res.json({ data: { id: user.id, email: user.email, name: user.name, role: user.role } })
})

authRouter.post('/logout', (_req, res) => {
  const { maxAge: _m, ...opts } = sessionCookieOptions()
  res.clearCookie(SESSION_COOKIE, opts)
  res.status(204).end()
})

/** Session probe for the admin app: 200 with the user, or 200 with null (no console noise). */
authRouter.get('/session', optionalAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.json({ data: req.user ?? null })
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.json({ data: req.user })
})

authRouter.post('/password', requireAuth, async (req, res) => {
  const b = parse(z.object({ currentPassword: z.string().min(1), newPassword: z.string().max(200) }), req.body)
  const problems = passwordProblems(b.newPassword)
  if (problems.length) throw badRequest('Please choose a stronger password.', { newPassword: [`Password needs ${problems.join(', ')}.`] })
  const { rows } = await query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [req.user!.id])
  if (!(await verifyPassword(b.currentPassword, rows[0].password_hash))) {
    throw badRequest('Your current password is incorrect.', { currentPassword: ['Incorrect password.'] })
  }
  const hash = await hashPassword(b.newPassword)
  await query('UPDATE users SET password_hash = $2 WHERE id = $1', [req.user!.id, hash])
  // Re-issue the session (old tokens are invalidated by the hash change).
  res.cookie(SESSION_COOKIE, signSession({ id: req.user!.id, password_hash: hash }), sessionCookieOptions())
  res.json({ data: { ok: true } })
})
