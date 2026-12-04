import { createApp } from './app.js'
import { env } from './config/env.js'
import { pool } from './db/pool.js'
import { logger } from './lib/logger.js'
import { startScoringRetryLoop } from './services/intelligence.js'

const app = createApp()
const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, email: env.smtpConfigured ? 'smtp' : 'not configured (emails logged as skipped)', intelligence: env.INTELLIGENCE_URL ?? 'not configured' },
    `FORMA API listening on http://localhost:${env.PORT}`,
  )
})
const stopRetry = startScoringRetryLoop()

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down')
  stopRetry()
  server.close(() => {
    pool.end().finally(() => process.exit(0))
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('unhandledRejection', (err) => logger.error({ err }, 'Unhandled promise rejection'))
