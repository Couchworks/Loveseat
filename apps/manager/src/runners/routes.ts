import {
  createRunnerRequestSchema,
  siteDefaultRunnerRequestSchema,
  updateRunnerRequestSchema,
  type OkResponse,
  runsOneAtOnce,
  type RunnerResponse,
  type RunnersResponse,
  type SiteDefaultRunnerResponse,
} from '@loveseat/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { DockerClient } from '../executor/docker.ts'
import type { Executor } from '../executor/executor.ts'
import type { SignInChecks } from './signIn.ts'
import { unpinRunner } from '../projects/store.ts'
import { idParam, jsonBody } from '../validation.ts'
import { setSiteDefaultRunner, siteDefaultRunnerId } from './siteDefault.ts'
import { createRunner, deleteRunner, findRunner, hasActiveRuns, listRunners, toRunner, updateRunner } from './store.ts'

export function runnerRoutes(config: Config, db: Db, executor: Executor, docker: DockerClient, signIns: SignInChecks) {
  const routes = new Hono<AuthEnv>()
  const view = (row: Parameters<typeof toRunner>[0]) => toRunner(row, config.workerImages)

  routes.get('/', (c) => {
    const runners = listRunners(db)
    signIns.refreshStale(runners)
    return c.json<RunnersResponse>({ runners: runners.map(view), defaultRunnerId: siteDefaultRunnerId(db) })
  })

  // Runs already queued keep their Runner, so nothing needs a kick.
  routes.put('/default', jsonBody(siteDefaultRunnerRequestSchema), (c) => {
    const { runnerId } = c.req.valid('json')
    if (runnerId !== null && !findRunner(db, runnerId)) return c.json({ error: 'No such Runner.' }, 400)
    setSiteDefaultRunner(db, runnerId)
    return c.json<SiteDefaultRunnerResponse>({ defaultRunnerId: runnerId })
  })

  routes.post('/:id/check', async (c) => {
    const id = idParam(c.req.param('id'))
    const runner = id ? findRunner(db, id) : null
    if (!runner) return c.json({ error: 'not found' }, 404)
    if (!runner.volumeName) return c.json({ error: 'An API key Runner has no sign-in to check.' }, 400)
    return c.json<RunnerResponse>({ runner: view(await signIns.check(runner)) })
  })

  routes.post('/', jsonBody(createRunnerRequestSchema), (c) => {
    const runner = createRunner(db, c.req.valid('json'), config.secretKey)
    return c.json<RunnerResponse>({ runner: view(runner) }, 201)
  })

  routes.patch('/:id', jsonBody(updateRunnerRequestSchema), (c) => {
    const id = idParam(c.req.param('id'))
    const request = c.req.valid('json')
    const existing = id ? findRunner(db, id) : null
    if (!existing) return c.json({ error: 'not found' }, 404)
    if (runsOneAtOnce(existing.vendor, existing.authKind) && (request.concurrency ?? 1) !== 1) {
      return c.json({ error: 'A Codex Runner on a ChatGPT subscription runs one Run at once.' }, 400)
    }
    const runner = updateRunner(db, existing.id, request, config.secretKey)!
    executor.kick()
    return c.json<RunnerResponse>({ runner: view(runner) })
  })

  routes.delete('/:id', async (c) => {
    const id = idParam(c.req.param('id'))
    const runner = id ? findRunner(db, id) : null
    if (!runner) return c.json({ error: 'not found' }, 404)
    if (hasActiveRuns(db, runner.id)) return c.json({ error: 'The Runner has queued or running Runs.' }, 409)
    deleteRunner(db, runner.id)
    unpinRunner(db, runner.id)
    const { volumeName } = runner
    if (volumeName) {
      await docker.removeVolume(volumeName).catch((error) => {
        console.error(`Could not remove the volume ${volumeName}:`, error)
      })
    }
    return c.json<OkResponse>({ ok: true })
  })

  return routes
}
