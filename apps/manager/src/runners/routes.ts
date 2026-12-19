import type { OkResponse, RunnerResponse, RunnersResponse } from '@sofa-lite/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { Executor } from '../executor/executor.ts'
import { idParam, jsonBody } from '../validation.ts'
import { createRunnerBody, updateRunnerBody } from './schemas.ts'
import { createRunner, deleteRunner, hasActiveRuns, listRunners, toRunner, updateRunner } from './store.ts'

export function runnerRoutes(config: Config, db: Db, executor: Executor) {
  const routes = new Hono<AuthEnv>()
  const view = (row: Parameters<typeof toRunner>[0]) => toRunner(row, config.workerImage)

  routes.get('/', (c) => c.json<RunnersResponse>({ runners: listRunners(db).map(view) }))

  routes.post('/', jsonBody(createRunnerBody), (c) => {
    const runner = createRunner(db, c.req.valid('json'), config.secretKey)
    return c.json<RunnerResponse>({ runner: view(runner) }, 201)
  })

  routes.patch('/:id', jsonBody(updateRunnerBody), (c) => {
    const id = idParam(c.req.param('id'))
    const runner = id && updateRunner(db, id, c.req.valid('json'), config.secretKey)
    if (!runner) return c.json({ error: 'not found' }, 404)
    executor.kick()
    return c.json<RunnerResponse>({ runner: view(runner) })
  })

  routes.delete('/:id', (c) => {
    const id = idParam(c.req.param('id'))
    if (id && hasActiveRuns(db, id)) return c.json({ error: 'The Runner has queued or running Runs.' }, 409)
    if (!id || !deleteRunner(db, id)) return c.json({ error: 'not found' }, 404)
    return c.json<OkResponse>({ ok: true })
  })

  return routes
}
