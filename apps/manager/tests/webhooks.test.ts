import type { WorkItemResponse, WorkItemsResponse } from '@sofa-lite/shared'
import { expect, it } from 'vitest'
import { createRun } from '../src/runs/store.ts'
import { createQuestion } from '../src/workItems/questions.ts'
import { findWorkItemByKey, setState } from '../src/workItems/store.ts'
import { commented, deliver, labeled, setUpProject } from './agent.ts'
import { fakeDocker } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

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
  const asking = createRun(db, { runnerId, repo: 'octo-org/web', branch: 'sofa/WEB-1', prompt: 'x', model: 'opus' })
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
