import {
  answerQuestionRequestSchema,
  createProjectRequestSchema,
  createRunnerRequestSchema,
  createRunRequestSchema,
  runAgainRequestSchema,
  runsQuerySchema,
  sendBackRequestSchema,
  siteDefaultRunnerRequestSchema,
  updateProjectRequestSchema,
  updateRunnerRequestSchema,
  type ApiRoute,
} from '@loveseat/shared'
import { handlers } from './handlers'
import { SampleProblem } from './problem'
import type { SampleRequest, SampleStore } from './types'

type Issue = { message: string; path: PropertyKey[] }
type Schema = {
  safeParse(value: unknown): { success: true; data: unknown } | { success: false; error: { issues: Issue[] } }
}

const bodySchemas: Partial<Record<ApiRoute, Schema>> = {
  'POST /api/runners': createRunnerRequestSchema,
  'PATCH /api/runners/:id': updateRunnerRequestSchema,
  'PUT /api/runners/default': siteDefaultRunnerRequestSchema,
  'POST /api/runs': createRunRequestSchema,
  'POST /api/projects': createProjectRequestSchema,
  'PATCH /api/projects/:key': updateProjectRequestSchema,
  'POST /api/work-items/:key/send-back': sendBackRequestSchema,
  'POST /api/work-items/:key/run-again': runAgainRequestSchema,
  'POST /api/questions/:id/answer': answerQuestionRequestSchema,
}

const querySchemas: Partial<Record<ApiRoute, Schema>> = { 'GET /api/runs': runsQuerySchema }

// Routes without a parameter first, so `/api/runs/active` isn't taken for a Run's id.
const routes = (Object.keys(handlers) as ApiRoute[]).sort((a, b) => a.split(':').length - b.split(':').length)

function match(method: string, pathname: string) {
  for (const route of routes) {
    const [routeMethod, pattern] = route.split(' ')
    if (routeMethod !== method) continue
    const names: string[] = []
    const regex = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, name: string) => (names.push(name), '([^/]+)'))}$`)
    const found = pathname.match(regex)
    if (found)
      return { route, params: Object.fromEntries(names.map((name, at) => [name, decodeURIComponent(found[at + 1])])) }
  }
  return null
}

// Worded as zod's prettifyError, which the manager answers with.
const prettified = (issues: Issue[]) =>
  issues.map(({ message, path }) => `✖ ${message}${path.length ? `\n  → at ${path.join('.')}` : ''}`).join('\n')

function parsed(schema: Schema | undefined, value: unknown) {
  if (!schema) return value
  const result = schema.safeParse(value)
  if (!result.success) throw new SampleProblem(400, prettified(result.error.issues))
  return result.data
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Answers a request as the manager would, from the sample store; every answer is fresh JSON, never the store itself. */
export async function respond(store: SampleStore, input: string, init: RequestInit = {}): Promise<Response> {
  const url = new URL(input, 'http://sample')
  const method = (init.method ?? 'GET').toUpperCase()
  try {
    if (method === 'POST' && url.pathname === '/auth/logout') {
      store.signedIn = false
      return new Response(null, { status: 204 })
    }
    const found = match(method, url.pathname)
    if (!found) throw new SampleProblem(404, `The sample backend has no ${method} ${url.pathname}.`)
    if (!store.signedIn && found.route !== 'GET /api/config') throw new SampleProblem(401, 'unauthorized')
    const handle = handlers[found.route] as (store: SampleStore, request: SampleRequest<ApiRoute>) => unknown
    const answer = handle(store, {
      params: found.params,
      body: parsed(bodySchemas[found.route], typeof init.body === 'string' ? JSON.parse(init.body) : undefined),
      query: parsed(querySchemas[found.route], Object.fromEntries(url.searchParams)),
    } as SampleRequest<ApiRoute>)
    return json(200, answer)
  } catch (error) {
    if (error instanceof SampleProblem) return json(error.status, { error: error.message })
    throw error
  }
}
