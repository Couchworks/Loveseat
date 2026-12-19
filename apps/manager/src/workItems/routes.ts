import {
  startWorkItemRunRequestSchema,
  type RunResponse,
  type WorkItemResponse,
  type WorkItemsResponse,
} from '@sofa-lite/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import type { Intake } from '../intake/intake.ts'
import { RunRefused } from '../intake/startRun.ts'
import { findRun, runsOfWorkItem } from '../runs/store.ts'
import { jsonBody } from '../validation.ts'
import { contributionsOf, toContribution } from './contributions.ts'
import { questionsOf, toQuestion } from './questions.ts'
import { findWorkItemByKey, listWorkItems, toWorkItem } from './store.ts'

export function workItemRoutes(db: Db, intake: Intake) {
  const routes = new Hono<AuthEnv>()
  const notFound = { error: 'not found' } as const

  routes.get('/', (c) => c.json<WorkItemsResponse>({ workItems: listWorkItems(db).map(toWorkItem) }))

  routes.get('/:key', (c) => {
    const found = findWorkItemByKey(db, c.req.param('key'))
    if (!found) return c.json(notFound, 404)
    return c.json<WorkItemResponse>({
      workItem: toWorkItem(found),
      runs: runsOfWorkItem(db, found.item.id),
      contributions: contributionsOf(db, found.item.id).map(toContribution),
      questions: questionsOf(db, found.item.id).map(toQuestion),
    })
  })

  routes.post('/:key/runs', jsonBody(startWorkItemRunRequestSchema), (c) => {
    const found = findWorkItemByKey(db, c.req.param('key'))
    if (!found) return c.json(notFound, 404)
    try {
      const run = intake.startRun(found, c.req.valid('json'))
      return c.json<RunResponse>({ run: findRun(db, run.id)! }, 201)
    } catch (error) {
      if (error instanceof RunRefused) return c.json({ error: error.message }, 409)
      throw error
    }
  })

  return routes
}
