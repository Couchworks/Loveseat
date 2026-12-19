import type { ConfigResponse, MeResponse } from '@sofa-lite/shared'
import { Hono } from 'hono'
import { requireUser, type AuthEnv } from './auth/requireUser.ts'
import type { Config } from './config.ts'
import type { Db } from './db/index.ts'
import { toUser } from './users.ts'

export function apiRoutes(config: Config, db: Db) {
  const api = new Hono<AuthEnv>()

  api.get('/config', (c) => c.json<ConfigResponse>({ devLogin: config.devLogin, githubLogin: config.github !== null }))

  api.use(requireUser(db))
  api.get('/me', (c) => c.json<MeResponse>({ user: toUser(c.var.user) }))
  api.all('*', (c) => c.json({ error: 'not found' }, 404))

  return api
}
