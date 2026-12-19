import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { Hono } from 'hono'
import type { Db } from '../db/index.ts'
import type { Intake } from '../intake/intake.ts'
import { hashRunToken } from '../intake/runToken.ts'
import { findRunningRunByToken } from '../runs/store.ts'
import { mcpServerFor } from './tools.ts'

// Stateless: each request gets a fresh server bound to the Run its bearer token belongs to.
export function mcpRoutes(db: Db, intake: Intake) {
  const routes = new Hono()
  routes.all('/', async (c) => {
    const token = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const run = token ? findRunningRunByToken(db, hashRunToken(token)) : null
    if (!run) return c.json({ error: 'unauthorized' }, 401)

    const server = mcpServerFor(run, intake)
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    })
    await server.connect(transport)
    return transport.handleRequest(c.req.raw)
  })
  return routes
}
