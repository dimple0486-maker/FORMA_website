import { pino } from 'pino'
import { env } from '../config/env.js'

export const logger = pino({
  level: env.isTest ? 'silent' : env.isProd ? 'info' : 'debug',
  redact: {
    paths: ['req.headers.cookie', 'req.headers.authorization', 'password', '*.password', '*.passwordHash', 'res.headers["set-cookie"]'],
    censor: '[redacted]',
  },
  base: { service: 'forma-api' },
})
