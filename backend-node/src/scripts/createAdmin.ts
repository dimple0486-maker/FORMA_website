/**
 * Creates (or resets) a staff account.
 *
 *   npm run admin:create -- --email you@studio.in --name "Your Name" [--role owner|admin|editor]
 *
 * Password: taken from the ADMIN_PASSWORD environment variable if set,
 * otherwise a strong random password is generated and printed ONCE.
 */
import { randomBytes } from 'node:crypto'
import { parseArgs } from 'node:util'
import { pool } from '../db/pool.js'
import { hashPassword, passwordProblems } from '../lib/password.js'

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string', default: 'owner' },
    // Used by the deploy start script: create the account once, never reset it on later restarts.
    'if-missing': { type: 'boolean', default: false },
  },
})

async function main() {
  const email = values.email?.trim().toLowerCase()
  const name = values.name?.trim()
  const role = values.role ?? 'owner'
  if (!email || !email.includes('@') || !name) {
    throw new Error('Usage: npm run admin:create -- --email you@studio.in --name "Your Name" [--role owner|admin|editor]')
  }
  if (!['owner', 'admin', 'editor'].includes(role)) throw new Error('role must be owner, admin or editor')

  if (values['if-missing']) {
    const existing = await pool.query('SELECT 1 FROM users WHERE email = $1', [email])
    if (existing.rowCount) {
      console.log(`Account ${email} already exists; leaving it unchanged.`)
      return
    }
  }

  const provided = process.env.ADMIN_PASSWORD
  const password = provided ?? `${randomBytes(12).toString('base64url')}A7`
  const problems = passwordProblems(password)
  if (problems.length) throw new Error(`ADMIN_PASSWORD must contain ${problems.join(', ')}`)

  const hash = await hashPassword(password)
  const r = await pool.query<{ id: number; inserted: boolean }>(
    `INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash,
       role = EXCLUDED.role, is_active = true, failed_logins = 0, locked_until = NULL
     RETURNING id, (xmax = 0) AS inserted`,
    [email, name, hash, role],
  )
  const row = r.rows[0]
  console.log(`${row.inserted ? 'Created' : 'Updated'} ${role} account #${row.id}: ${email}`)
  if (!provided) console.log(`Temporary password (shown once — store it in a password manager): ${password}`)
}

main()
  .catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())
