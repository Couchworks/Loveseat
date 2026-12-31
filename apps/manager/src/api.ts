import type { ConfigResponse, InboxResponse, MeResponse } from '@loveseat/shared'
import { Hono } from 'hono'
import { attachmentRoutes } from './artifacts/routes.ts'
import { requireUser, type AuthEnv } from './auth/requireUser.ts'
import type { Config } from './config.ts'
import type { Db } from './db/index.ts'
import { githubRoutes } from './github/routes.ts'
import { fileRoutes } from './privateFiles/routes.ts'
import { projectRoutes } from './projects/routes.ts'
import { runnerRoutes } from './runners/routes.ts'
import { runnersToSignIn, toRunner } from './runners/store.ts'
import { runRoutes } from './runs/routes.ts'
import type { Services } from './services.ts'
import { toUser } from './users.ts'
import { inboxItems } from './workItems/inbox.ts'
import { questionRoutes } from './workItems/questionRoutes.ts'
import { workItemRoutes } from './workItems/routes.ts'

export function apiRoutes(
  config: Config,
  db: Db,
  { executor, live, intake, github, docker, listings, signIns, artifacts }: Services,
) {
  const api = new Hono<AuthEnv>()

  api.get('/config', (c) =>
    c.json<ConfigResponse>({ devLogin: config.devLogin, githubLogin: config.github !== null, models: config.models }),
  )

  api.use(requireUser(db))
  api.get('/me', (c) => c.json<MeResponse>({ user: toUser(c.var.user) }))
  api.route('/runners', runnerRoutes(config, db, executor, docker, signIns))
  api.route('/runs', runRoutes(config, db, executor, live))
  api.route('/github', githubRoutes(db, github))
  api.route('/projects/:key/files', fileRoutes(db, listings))
  api.route('/projects', projectRoutes(db, github, docker))
  api.route('/work-items', workItemRoutes(config, db, intake))
  api.route('/attachments', attachmentRoutes(db, artifacts))
  api.route('/questions', questionRoutes(db, intake))
  api.get('/inbox', (c) =>
    c.json<InboxResponse>({
      items: inboxItems(db),
      runnersToSignIn: runnersToSignIn(db).map((runner) => toRunner(runner, config.workerImages)),
    }),
  )
  api.all('*', (c) => c.json({ error: 'not found' }, 404))

  return api
}
