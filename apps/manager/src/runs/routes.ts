import {
  createRunRequestSchema,
  runsQuerySchema,
  type ActiveRunsResponse,
  type RunResponse,
  type RunsResponse,
} from '@loveseat/shared'
import { Hono } from 'hono'
import { attachmentsOfRun } from '../artifacts/attachments.ts'
import { browserUrls } from '../artifacts/browserUrls.ts'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { Executor } from '../executor/executor.ts'
import { findRunner } from '../runners/store.ts'
import { idParam, jsonBody, queryParams } from '../validation.ts'
import type { Live } from './live.ts'
import { activeRuns, createRun, findRun, listRuns } from './store.ts'
import { streamRunEvents } from './stream.ts'

export function runRoutes(config: Config, db: Db, executor: Executor, live: Live) {
  const routes = new Hono<AuthEnv>()
  const notFound = { error: 'not found' } as const
  const responseOf = (id: number): RunResponse => {
    const attachments = attachmentsOfRun(db, id)
    const urls = browserUrls(config.publicUrl, config.artifacts?.url ?? null, attachments)
    return { run: findRun(db, id)!, attachments: attachments.map(urls.attachment) }
  }

  routes.get('/', queryParams(runsQuerySchema), (c) => c.json<RunsResponse>(listRuns(db, c.req.valid('query').before)))

  // Above `/:id`, which would otherwise take `active` as an id and answer 404.
  routes.get('/active', (c) => c.json<ActiveRunsResponse>({ runs: activeRuns(db) }))

  routes.post('/', jsonBody(createRunRequestSchema), (c) => {
    const request = c.req.valid('json')
    const runner = findRunner(db, request.runnerId)
    if (!runner) return c.json({ error: 'No such Runner.' }, 400)
    const { id } = createRun(db, { ...request, vendor: runner.vendor })
    executor.kick()
    return c.json<RunResponse>(responseOf(id), 201)
  })

  routes.get('/:id', (c) => {
    const run = findRun(db, idParam(c.req.param('id')) ?? 0)
    return run ? c.json<RunResponse>(responseOf(run.id)) : c.json(notFound, 404)
  })

  routes.get('/:id/events', (c) => {
    const run = findRun(db, idParam(c.req.param('id')) ?? 0)
    return run ? streamRunEvents(c, db, live, run.id) : c.json(notFound, 404)
  })

  routes.post('/:id/cancel', async (c) => {
    const id = idParam(c.req.param('id')) ?? 0
    if (!findRun(db, id)) return c.json(notFound, 404)
    await executor.cancel(id)
    return c.json<RunResponse>(responseOf(id))
  })

  return routes
}
