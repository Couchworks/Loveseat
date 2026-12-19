import { Hono } from 'hono'
import { apiRoutes } from './api.ts'
import { authRoutes } from './auth/routes.ts'
import type { Config } from './config.ts'
import type { Db } from './db/index.ts'
import { serveWeb } from './web.ts'

export function createApp(config: Config, db: Db) {
  const app = new Hono()
  app.get('/healthz', (c) => c.json({ ok: true }))
  app.route('/auth', authRoutes(config, db))
  app.route('/api', apiRoutes(config, db))
  serveWeb(app, config.webDist)
  return app
}
