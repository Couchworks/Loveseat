import {
  createRunnerRequestSchema,
  updateRunnerRequestSchema,
  type OkResponse,
  type RunnerResponse,
  type RunnersResponse,
} from '@sofa-lite/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { DockerClient } from '../executor/docker.ts'
import type { Executor } from '../executor/executor.ts'
import { idParam, jsonBody } from '../validation.ts'
import { createRunner, deleteRunner, findRunner, hasActiveRuns, listRunners, toRunner, updateRunner } from './store.ts'
import { volumeOf } from './volume.ts'

export function runnerRoutes(config: Config, db: Db, executor: Executor, docker: DockerClient) {
  const routes = new Hono<AuthEnv>()
  const view = (row: Parameters<typeof toRunner>[0]) => toRunner(row, config.workerImage)

  routes.get('/', (c) => c.json<RunnersResponse>({ runners: listRunners(db).map(view) }))

  routes.post('/', jsonBody(createRunnerRequestSchema), (c) => {
    const runner = createRunner(db, c.req.valid('json'), config.secretKey)
    return c.json<RunnerResponse>({ runner: view(runner) }, 201)
  })

  routes.patch('/:id', jsonBody(updateRunnerRequestSchema), (c) => {
    const id = idParam(c.req.param('id'))
    const runner = id && updateRunner(db, id, c.req.valid('json'), config.secretKey)
    if (!runner) return c.json({ error: 'not found' }, 404)
    executor.kick()
    return c.json<RunnerResponse>({ runner: view(runner) })
  })

  routes.delete('/:id', async (c) => {
    const id = idParam(c.req.param('id'))
    const runner = id ? findRunner(db, id) : null
    if (!runner) return c.json({ error: 'not found' }, 404)
    if (hasActiveRuns(db, runner.id)) return c.json({ error: 'The Runner has queued or running Runs.' }, 409)
    deleteRunner(db, runner.id)
    if (runner.authKind === 'subscription') {
      await docker.removeVolume(volumeOf(runner.id)).catch((error) => {
        console.error(`Could not remove the volume ${volumeOf(runner.id)}:`, error)
      })
    }
    return c.json<OkResponse>({ ok: true })
  })

  return routes
}
