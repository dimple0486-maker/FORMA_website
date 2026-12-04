import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { query } from '../db/pool.js'
import { forbidden, unauthorized } from '../lib/errors.js'

export const SESSION_COOKIE = 'forma_session'

export type Role = 'editor' | 'admin' | 'owner'
const RANK: Record<Role, number> = { editor: 10, admin: 20, owner: 30 }

export interface SessionUser {
  id: number
  email: string
  name: string
  role: Role
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: SessionUser
  }
}

interface TokenPayload {
  sub: string
  ver: string // first chars of password hash: changing the password revokes old sessions
}

export function signSession(user: { id: number; password_hash: string }) {
  const payload: TokenPayload = { sub: String(user.id), ver: user.password_hash.slice(-10) }
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: 'forma-api',
    audience: 'forma-admin',
  })
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'strict' as const,
    path: '/api',
    maxAge: 8 * 60 * 60 * 1000,
  }
}

/** Verifies the session cookie (or Bearer token) and loads the current user from the database. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization
  const token: string | undefined = req.cookies?.[SESSION_COOKIE] ?? (header?.startsWith('Bearer ') ? header.slice(7) : undefined)
  if (!token) return next(unauthorized())

  let payload: TokenPayload
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'forma-api', audience: 'forma-admin' }) as TokenPayload
  } catch {
    return next(unauthorized('Your session has expired. Please sign in again.'))
  }

  const { rows } = await query<SessionUser & { password_hash: string; is_active: boolean }>(
    'SELECT id, email, name, role, password_hash, is_active FROM users WHERE id = $1',
    [Number(payload.sub)],
  )
  const u = rows[0]
  if (!u || !u.is_active || u.password_hash.slice(-10) !== payload.ver) return next(unauthorized('Your session is no longer valid. Please sign in again.'))
  req.user = { id: u.id, email: u.email, name: u.name, role: u.role }
  next()
}

/** Like requireAuth, but never fails: sets req.user when a valid session exists. */
export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  void requireAuth(req, res, () => next())
}

/** Requires at least the given role (owner > admin > editor). Use after requireAuth. */
export function requireRole(min: Role) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized())
    if (RANK[req.user.role] < RANK[min]) return next(forbidden())
    next()
  }
}

export const hasRole = (user: SessionUser | undefined, min: Role) => Boolean(user && RANK[user.role] >= RANK[min])
