import type { QuestionsResponse, WorkItemResponse, WorkItemsResponse } from '@sofa-lite/shared'
import { expect, it } from 'vitest'
import { createRun, updateRun } from '../src/runs/store.ts'
import { createQuestion } from '../src/workItems/questions.ts'
import { findWorkItemByKey, setState } from '../src/workItems/store.ts'
import { commented, deliver, issueEvent, labeled, setUpProject } from './agent.ts'
import { fakeDocker } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

const askingRun = (runnerId: number) => ({
  runnerId,
  repo: 'octo-org/web',
  branch: 'sofa/WEB-1',
  prompt: 'x',
  model: 'opus',
})

it('creates one Work Item for a labelled issue, however often the label comes', async () => {
  const { app } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)

  expect((await deliver(app, 'issues', labeled('bug'))).status).toBe(200)
  expect((await deliver(app, 'issues', labeled())).status).toBe(200)
  expect((await deliver(app, 'issues', labeled())).status).toBe(200)

  const { workItems } = (await (await send('GET', '/api/work-items')).json()) as WorkItemsResponse
  expect(workItems).toMatchObject([{ key: 'WEB-1', title: 'Add a dark mode', state: 'open', issueNumber: 7 }])
})

it('rejects a delivery with a bad signature', async () => {
  const { app } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)

  const response = await deliver(app, 'issues', labeled(), 'not-the-secret')

  expect(response.status).toBe(401)
  expect(((await (await send('GET', '/api/work-items')).json()) as WorkItemsResponse).workItems).toEqual([])
})

it('answers the open Question with a reply on the issue and queues a Run', async () => {
  const { app, db, services } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  const { runnerId } = await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  const { item } = findWorkItemByKey(db, 'WEB-1')!
  const asking = createRun(db, askingRun(runnerId))
  createQuestion(db, item.id, asking.id, 'Which colours?')
  setState(db, item.id, 'waiting')

  await deliver(app, 'issue_comment', commented('Use the brand colours.', 'drive-by', 'NONE'))
  await deliver(app, 'issue_comment', commented('Use the grey palette.'))
  await services.idle()

  const read = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(read.questions).toMatchObject([
    { text: 'Which colours?', answer: 'Use the grey palette.', answeredBy: 'octo' },
  ])
  expect(read.runs[0]).toMatchObject({ workItemKey: 'WEB-1', model: 'opus', branch: 'sofa/WEB-1' })
})

it('stops the Work Item when its issue closes: Runs cancelled, Questions closed, replies ignored', async () => {
  const docker = fakeDocker(() => ({ lines: [], hold: new Promise<void>(() => {}) }))
  const { app, db, services } = testApp({}, docker.client, fakeGitHub().client)
  const { send } = await signIn(app)
  const { runnerId } = await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  const { item } = findWorkItemByKey(db, 'WEB-1')!
  const asking = createRun(db, { ...askingRun(runnerId), workItemId: item.id })
  updateRun(db, asking.id, { status: 'succeeded' })
  createQuestion(db, item.id, asking.id, 'Which colours?')
  await send('POST', '/api/work-items/WEB-1/runs', {})
  while (docker.started.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))

  await deliver(app, 'issues', issueEvent('closed'))
  await deliver(app, 'issue_comment', commented('Use the grey palette.'))
  await services.idle()

  const read = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(read.workItem.state).toBe('closed')
  expect(read.runs.map((run) => run.status)).toEqual(['cancelled', 'succeeded'])
  expect(read.questions).toMatchObject([{ answer: null, closedAt: expect.any(String) }])
  expect(((await (await send('GET', '/api/questions')).json()) as QuestionsResponse).questions).toEqual([])
})

it('opens a closed Work Item again on reopen, unless the label is gone', async () => {
  const github = fakeGitHub()
  const { app, services } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  await send('POST', '/api/work-items/WEB-1/runs', {})
  await services.idle()
  const state = async () =>
    ((await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse).workItem.state

  await deliver(app, 'issues', issueEvent('closed'))
  await deliver(app, 'issues', issueEvent('reopened', ['bug']))
  await services.idle()
  expect(await state()).toBe('closed')
  expect(github.comments[0].body).toContain('**State:** Closed')

  await deliver(app, 'issues', issueEvent('reopened'))
  await services.idle()
  expect(await state()).toBe('open')
  expect(github.comments[0].body).toContain('**State:** Open')
})
