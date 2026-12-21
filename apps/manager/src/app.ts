import { Hono } from 'hono'
import { apiRoutes } from './api.ts'
import { authRoutes } from './auth/routes.ts'
import type { Config } from './config.ts'
import type { Db } from './db/index.ts'
import { forwardRoutes } from './forward/routes.ts'
import { webhookRoutes } from './github/webhookRoutes.ts'
import { mcpRoutes } from './mcp/routes.ts'
import type { Services } from './services.ts'
import { serveWeb } from './web.ts'

export function createApp(config: Config, db: Db, services: Services) {
  const app = new Hono()
  app.get('/healthz', (c) => c.json({ ok: true }))
  app.route('/auth', authRoutes(config, db))
  app.route('/api', apiRoutes(config, db, services))
  app.route('/mcp', mcpRoutes(db, services.intake))
  app.route('/forward', forwardRoutes(config, services.forwards))
  if (config.webhookSecret)
    app.route('/webhooks', webhookRoutes(config.webhookSecret, db, services.intake, services.github))
  serveWeb(app, config.webDist)
  return app
}
