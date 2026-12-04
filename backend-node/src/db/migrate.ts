/**
 * Minimal, dependable SQL migration runner.
 * Applies database/migrations/NNN_*.sql in order, each in its own transaction,
 * recording applied versions (with a checksum) in schema_migrations.
 *
 *   npm run db:migrate
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from './pool.js'

const MIGRATIONS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../database/migrations')

export async function migrate(log: (msg: string) => void = console.log) {
  const client = await pool.connect()
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`)
    // Serialise concurrent runners.
    await client.query('SELECT pg_advisory_lock(727274)')

    const applied = new Map(
      (await client.query<{ version: string; checksum: string }>('SELECT version, checksum FROM schema_migrations')).rows.map((r) => [r.version, r.checksum]),
    )
    const files = readdirSync(MIGRATIONS_DIR).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort()
    let count = 0

    for (const file of files) {
      const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
      const checksum = createHash('sha256').update(sql).digest('hex')
      const version = file.replace(/\.sql$/, '')
      const prev = applied.get(version)
      if (prev) {
        if (prev !== checksum) throw new Error(`Migration ${file} was modified after being applied. Create a new migration instead.`)
        continue
      }
      log(`→ applying ${file}`)
      await client.query('BEGIN')
      try {
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)', [version, checksum])
        await client.query('COMMIT')
        count++
      } catch (err) {
        await client.query('ROLLBACK')
        throw new Error(`Migration ${file} failed: ${(err as Error).message}`)
      }
    }
    log(count ? `✓ ${count} migration(s) applied` : '✓ database is up to date')
  } finally {
    await client.query('SELECT pg_advisory_unlock(727274)').catch(() => undefined)
    client.release()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  migrate()
    .then(() => pool.end())
    .catch(async (err) => {
      console.error(err.message)
      await pool.end()
      process.exit(1)
    })
}
