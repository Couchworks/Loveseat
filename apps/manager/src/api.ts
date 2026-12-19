import type { ConfigResponse, MeResponse } from '@sofa-lite/shared'
import { Hono } from 'hono'
import { requireUser, type AuthEnv } from './auth/requireUser.ts'
import type { Config } from './config.ts'
import type { Db } from './db/index.ts'
import type { Executor } from './executor/executor.ts'
import { runnerRoutes } from './runners/routes.ts'
import type { Live } from './runs/live.ts'
import { runRoutes } from './runs/routes.ts'
import { toUser } from './users.ts'

export type Services = { executor: Executor; live: Live }

export function apiRoutes(config: Config, db: Db, { executor, live }: Services) {
  const api = new Hono<AuthEnv>()

  api.get('/config', (c) => c.json<ConfigResponse>({ devLogin: config.devLogin, githubLogin: config.github !== null }))

  api.use(requireUser(db))
  api.get('/me', (c) => c.json<MeResponse>({ user: toUser(c.var.user) }))
  api.route('/runners', runnerRoutes(config, db, executor))
  api.route('/runs', runRoutes(db, executor, live))
  api.all('*', (c) => c.json({ error: 'not found' }, 404))

  return api
}
