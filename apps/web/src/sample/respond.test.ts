import {
  activeRunsResponseSchema,
  configResponseSchema,
  githubResponseSchema,
  inboxResponseSchema,
  meResponseSchema,
  projectResponseSchema,
  projectsResponseSchema,
  questionsResponseSchema,
  runnersResponseSchema,
  runResponseSchema,
  runsResponseSchema,
  workItemResponseSchema,
  workItemsResponseSchema,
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

describe('every GET answer parses with its shared schema', () => {
  it.each([
    ['/api/me', meResponseSchema],
    ['/api/config', configResponseSchema],
    ['/api/github', githubResponseSchema],
    ['/api/runners', runnersResponseSchema],
    ['/api/runs', runsResponseSchema],
    ['/api/runs?before=20', runsResponseSchema],
    ['/api/runs/active', activeRunsResponseSchema],
    ['/api/runs/1', runResponseSchema],
    ['/api/projects', projectsResponseSchema],
    ['/api/projects/ACME', projectResponseSchema],
    ['/api/projects/ACME/work-items', workItemsResponseSchema],
    ['/api/work-items', workItemsResponseSchema],
    ...workItemKeys.map((key) => [`/api/work-items/${key}`, workItemResponseSchema] as const),
    ['/api/inbox', inboxResponseSchema],
    ['/api/questions', questionsResponseSchema],
  ] as const)('%s', async (url, schema) => {
    const { status, body } = await call(url)
    expect(status).toBe(200)
    expect(() => schema.parse(body)).not.toThrow()
  })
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
