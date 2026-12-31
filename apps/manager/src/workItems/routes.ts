import {
  runAgainRequestSchema,
  sendBackRequestSchema,
  type WorkItemResponse,
  type WorkItemsResponse,
} from '@loveseat/shared'
import { Hono, type Context } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import { FlowRefused } from '../flow/context.ts'
import type { Intake } from '../intake/intake.ts'
import { jsonBody } from '../validation.ts'
import { workItemDetails } from './details.ts'
import { findWorkItemByKey, listWorkItems, toWorkItem, type WorkItemWithProject } from './store.ts'

export function workItemRoutes(config: Config, db: Db, intake: Intake) {
  const routes = new Hono<AuthEnv>()
  const notFound = { error: 'not found' } as const

  routes.get('/', (c) => c.json<WorkItemsResponse>({ workItems: listWorkItems(db).map(toWorkItem) }))

  routes.get('/:key', (c) => {
    const found = findWorkItemByKey(db, c.req.param('key'))
    return found ? c.json<WorkItemResponse>(workItemDetails(db, config, found.item.id)) : c.json(notFound, 404)
  })

  /** Runs a User's decision on the Work Item and answers with the Work Item as it stands after. */
  async function decide(c: Context<AuthEnv>, act: (found: WorkItemWithProject) => Promise<void>) {
    const found = findWorkItemByKey(db, c.req.param('key') ?? '')
    if (!found) return c.json(notFound, 404)
    try {
      await act(found)
    } catch (error) {
      if (error instanceof FlowRefused) return c.json({ error: error.message }, 409)
      throw error
    }
    return c.json<WorkItemResponse>(workItemDetails(db, config, found.item.id))
  }

  routes.post('/:key/approve', (c) => decide(c, (found) => intake.approve(found, c.var.user.login)))
  routes.post('/:key/send-back', jsonBody(sendBackRequestSchema), (c) =>
    decide(c, (found) => intake.sendBack(found, c.req.valid('json').note, c.var.user.login)),
  )
  routes.post('/:key/accept', (c) => decide(c, (found) => intake.accept(found, c.var.user.login)))
  routes.post('/:key/retry', (c) => decide(c, (found) => intake.retry(found)))
  routes.post('/:key/run-again', jsonBody(runAgainRequestSchema), (c) =>
    decide(c, (found) => intake.runAgain(found, c.req.valid('json').phase)),
  )

  return routes
}
