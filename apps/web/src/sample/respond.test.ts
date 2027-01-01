import {
  activeRunsResponseSchema,
  configResponseSchema,
  githubResponseSchema,
  inboxResponseSchema,
  meResponseSchema,
  personasResponseSchema,
  projectResponseSchema,
  projectsResponseSchema,
  questionsResponseSchema,
  runnersResponseSchema,
  runResponseSchema,
  runsResponseSchema,
  skillsResponseSchema,
  workItemResponseSchema,
  workItemsResponseSchema,
  type ApiRoute,
  type ApiRoutes,
  type InboxResponse,
} from '@loveseat/shared'
import { describe, expect, it } from 'vitest'
import { respond } from './respond'
import { createSampleStore } from './store'

const call = async (url: string, method = 'GET', body?: unknown, store = createSampleStore()) => {
  const response = await respond(store, url, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  return { status: response.status, body: response.status === 204 ? null : await response.json() }
}

const workItemKeys = createSampleStore().workItems.map((sample) => sample.workItem.key)

type GetRoute = Extract<ApiRoute, `GET ${string}`>

// Typed over every GET route, so a new one fails typecheck until it is listed here.
const getAnswers: {
  [R in GetRoute]: { urls: string[]; schema: { parse(value: unknown): ApiRoutes[R]['response'] } }
} = {
  'GET /api/me': { urls: ['/api/me'], schema: meResponseSchema },
  'GET /api/config': { urls: ['/api/config'], schema: configResponseSchema },
  'GET /api/github': { urls: ['/api/github'], schema: githubResponseSchema },
  'GET /api/runners': { urls: ['/api/runners'], schema: runnersResponseSchema },
  'GET /api/runs': { urls: ['/api/runs', '/api/runs?before=20'], schema: runsResponseSchema },
  'GET /api/runs/active': { urls: ['/api/runs/active'], schema: activeRunsResponseSchema },
  'GET /api/runs/:id': { urls: ['/api/runs/1'], schema: runResponseSchema },
  'GET /api/projects': { urls: ['/api/projects'], schema: projectsResponseSchema },
  'GET /api/projects/:key': { urls: ['/api/projects/ACME'], schema: projectResponseSchema },
  'GET /api/projects/:key/work-items': { urls: ['/api/projects/ACME/work-items'], schema: workItemsResponseSchema },
  'GET /api/projects/:key/personas': {
    urls: ['/api/projects/ACME/personas', '/api/projects/DOCS/personas'],
    schema: personasResponseSchema,
  },
  'GET /api/projects/:key/skills': {
    urls: ['/api/projects/ACME/skills', '/api/projects/DOCS/skills'],
    schema: skillsResponseSchema,
  },
  'GET /api/work-items': { urls: ['/api/work-items'], schema: workItemsResponseSchema },
  'GET /api/work-items/:key': {
    urls: workItemKeys.map((key) => `/api/work-items/${key}`),
    schema: workItemResponseSchema,
  },
  'GET /api/inbox': { urls: ['/api/inbox'], schema: inboxResponseSchema },
  'GET /api/questions': { urls: ['/api/questions'], schema: questionsResponseSchema },
}

describe('every GET answer parses with its shared schema', () => {
  it.each(Object.values(getAnswers).flatMap(({ urls, schema }) => urls.map((url) => [url, schema] as const)))(
    '%s',
    async (url, schema) => {
      const { status, body } = await call(url)
      expect(status).toBe(200)
      expect(() => schema.parse(body)).not.toThrow()
    },
  )
})

it("keeps a cancelled Run's attachments", async () => {
  const store = createSampleStore()
  const withAttachments = store.runs.find((run) =>
    store.workItems.some((sample) => sample.attachments.some((one) => one.runId === run.id)),
  )!
  withAttachments.status = 'running'
  const { body: before } = await call(`/api/runs/${withAttachments.id}`, 'GET', undefined, store)
  const { body: cancelled } = await call(`/api/runs/${withAttachments.id}/cancel`, 'POST', undefined, store)
  expect(before.attachments).not.toHaveLength(0)
  expect(cancelled.run.status).toBe('cancelled')
  expect(cancelled.attachments).toEqual(before.attachments)
})

it('shows what a User did until the sample starts over', async () => {
  const store = createSampleStore()
  const inboxIds = async () =>
    ((await call('/api/inbox', 'GET', undefined, store)).body as InboxResponse).items.map((item) => item.id)
  const open = store.workItems
    .find((sample) => sample.workItem.key === 'ACME-4')!
    .questions.find((question) => !question.answer)!
  const before = await inboxIds()
  expect(before).toEqual(expect.arrayContaining(['gate-ACME-2', 'validate-ACME-5', `question-${open.id}`]))

  expect((await call('/api/work-items/ACME-2/approve', 'POST', undefined, store)).status).toBe(200)
  expect((await call('/api/work-items/ACME-5/accept', 'POST', undefined, store)).status).toBe(200)
  expect((await call(`/api/questions/${open.id}/answer`, 'POST', { answer: '30 days.' }, store)).status).toBe(200)
  const project = { key: 'SHOP', name: 'Shop', repo: 'acme/billing', defaultRunnerId: 1 }
  expect((await call('/api/projects', 'POST', project, store)).status).toBe(200)

  const after = await inboxIds()
  expect(after).not.toContain('gate-ACME-2')
  expect(after).not.toContain('validate-ACME-5')
  expect(after).not.toContain(`question-${open.id}`)
  const keys = (await call('/api/projects', 'GET', undefined, store)).body.projects.map(
    (one: { key: string }) => one.key,
  )
  expect(keys).toContain('SHOP')
  const fresh = (await call('/api/inbox')).body as InboxResponse
  expect(fresh.items.map((item) => item.id)).toEqual(before)
})

it('sets the site default Runner, refuses an unknown one, and clears it when that Runner is deleted', async () => {
  const store = createSampleStore()
  const siteDefault = async () => (await call('/api/runners', 'GET', undefined, store)).body.defaultRunnerId
  const [runner] = store.runners.filter((one) => one.id !== store.defaultRunnerId)

  expect((await call('/api/runners/default', 'PUT', { runnerId: runner.id }, store)).status).toBe(200)
  expect(await siteDefault()).toBe(runner.id)
  expect((await call('/api/runners/default', 'PUT', { runnerId: 999 }, store)).status).toBe(400)
  expect((await call(`/api/runners/${runner.id}`, 'DELETE', undefined, store)).status).toBe(200)
  expect(await siteDefault()).toBeNull()
})

it('answers like the manager for unknown keys, bad bodies and a signed-out user', async () => {
  const store = createSampleStore()
  expect(await call('/api/work-items/ACME-99', 'GET', undefined, store)).toEqual({
    status: 404,
    body: { error: 'not found' },
  })
  expect((await call('/api/work-items/ACME-2/send-back', 'POST', { note: ' ' }, store)).status).toBe(400)
  expect((await call('/auth/logout', 'POST', undefined, store)).status).toBe(204)
  expect((await call('/api/me', 'GET', undefined, store)).status).toBe(401)
})
