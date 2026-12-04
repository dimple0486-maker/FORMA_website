import { Router } from 'express'
import { z } from 'zod'
import { query } from '../../db/pool.js'
import { badRequest, notFound } from '../../lib/errors.js'
import { hashPassword, passwordProblems } from '../../lib/password.js'
import { idParam, parse } from '../../lib/validate.js'
import { requireRole } from '../../middleware/auth.js'

/** Staff accounts. Listing is open to admins (for assignment); changes are owner-only. */
export const adminUsersRouter = Router()

const USER_COLUMNS = `id, email, name, role, is_active AS "isActive", last_login_at AS "lastLoginAt", created_at AS "createdAt"`

adminUsersRouter.get('/users', requireRole('admin'), async (_req, res) => {
  const { rows } = await query(`SELECT ${USER_COLUMNS} FROM users ORDER BY is_active DESC, name`)
  res.json({ data: rows })
})

adminUsersRouter.get('/roles', requireRole('admin'), async (_req, res) => {
  const { rows } = await query('SELECT slug, name, description FROM roles ORDER BY rank DESC')
  res.json({ data: rows })
})

const password = z.string().superRefine((pw, ctx) => {
  const p = passwordProblems(pw)
  if (p.length) ctx.addIssue({ code: 'custom', message: `Password needs ${p.join(', ')}.` })
})

adminUsersRouter.post('/users', requireRole('owner'), async (req, res) => {
  const b = parse(
    z.object({
      email: z.string().trim().toLowerCase().pipe(z.email()),
      name: z.string().trim().min(1).max(120),
      role: z.enum(['owner', 'admin', 'editor']),
      password,
    }),
    req.body,
  )
  const { rows } = await query(`INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, $3, $4) RETURNING ${USER_COLUMNS}`, [
    b.email, b.name, b.role, await hashPassword(b.password),
  ])
  res.status(201).json({ data: rows[0] })
})

adminUsersRouter.patch('/users/:id', requireRole('owner'), async (req, res) => {
  const id = idParam(req.params.id)
  const b = parse(
    z.object({
      name: z.string().trim().min(1).max(120).optional(),
      role: z.enum(['owner', 'admin', 'editor']).optional(),
      isActive: z.boolean().optional(),
      password: password.optional(),
    }),
    req.body,
  )
  if (id === req.user!.id && (b.isActive === false || (b.role && b.role !== 'owner'))) {
    throw badRequest('You cannot deactivate or demote your own account.')
  }
  if (b.isActive === false || (b.role && b.role !== 'owner')) {
    const owners = await query<{ n: number }>(`SELECT count(*)::int AS n FROM users WHERE role = 'owner' AND is_active AND id <> $1`, [id])
    const target = await query<{ role: string }>('SELECT role FROM users WHERE id = $1', [id])
    if (target.rows[0]?.role === 'owner' && owners.rows[0].n === 0) throw badRequest('At least one active owner is required.')
  }
  const { rows } = await query(
    `UPDATE users SET name = coalesce($2, name), role = coalesce($3, role), is_active = coalesce($4, is_active),
       password_hash = coalesce($5, password_hash), failed_logins = CASE WHEN $5 IS NULL THEN failed_logins ELSE 0 END,
       locked_until = CASE WHEN $5 IS NULL THEN locked_until ELSE NULL END
     WHERE id = $1 RETURNING ${USER_COLUMNS}`,
    [id, b.name ?? null, b.role ?? null, b.isActive ?? null, b.password ? await hashPassword(b.password) : null],
  )
  if (!rows[0]) throw notFound('User')
  res.json({ data: rows[0] })
})
