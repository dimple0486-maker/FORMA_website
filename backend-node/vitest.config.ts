import { readFileSync, existsSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

/** Tests run against a separate `forma_test` database (same credentials as .env). */
function loadEnv(): Record<string, string> {
  if (!existsSync('.env')) return {}
  const out: Record<string, string> = {}
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, '')
  }
  return out
}
const base = loadEnv()
const testDb = process.env.TEST_DATABASE_URL ?? base.DATABASE_URL?.replace(/\/forma(\?|$)/, '/forma_test$1')

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    hookTimeout: 60_000,
    testTimeout: 30_000,
    env: {
      ...base,
      NODE_ENV: 'test',
      DATABASE_URL: testDb ?? '',
      INTELLIGENCE_URL: '',
      INTELLIGENCE_SERVICE_KEY: '',
      SMTP_HOST: '',
      UPLOAD_DIR: 'uploads-test',
    },
  },
})
