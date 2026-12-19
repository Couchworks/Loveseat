import type { ProjectResponse, RunsResponse, WorkItemsResponse } from '@sofa-lite/shared'
import { expect, it } from 'vitest'
import { contributions, questions } from '../src/db/schema.ts'
import { createContribution } from '../src/workItems/contributions.ts'
import { connectAgent, deliver, labeled, setUpProject } from './agent.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

it('edits a Project, but never its key or repo', async () => {
  const { app } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)

  const edited = await send('PATCH', '/api/projects/WEB', { name: 'Site', label: 'agent', key: 'X', repo: 'a/b' })

  expect(((await edited.json()) as ProjectResponse).project).toMatchObject({
    key: 'WEB',
    repo: 'octo-org/web',
    name: 'Site',
    label: 'agent',
  })
})

it('deletes a Project with its Work Items once no Run is active, and keeps the Runs', async () => {
  let release = () => {}
  const hold = new Promise<void>((resolve) => (release = resolve))
  const docker = fakeDocker(() => ({ lines: fixtureLines, hold }))
  const { app, db, services } = testApp({}, docker.client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  await send('POST', '/api/work-items/WEB-1/runs', {})
  while (docker.started.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
  const agent = await connectAgent(app, docker.started[0].env.SOFA_RUN_TOKEN)
  await agent.callTool({ name: 'ask', arguments: { question: 'Which colours?' } })

  expect((await send('DELETE', '/api/projects/WEB')).status).toBe(409)
  release()
  await services.idle()
  createContribution(db, Number(docker.started[0].env.SOFA_RUN_ID), 'Earlier work.', 'blocked')
  expect(db.select().from(contributions).all()).toHaveLength(1)
  expect((await send('DELETE', '/api/projects/WEB')).status).toBe(200)

  expect((await send('GET', '/api/projects/WEB')).status).toBe(404)
  expect(((await (await send('GET', '/api/work-items')).json()) as WorkItemsResponse).workItems).toEqual([])
  expect(db.select().from(questions).all()).toEqual([])
  expect(db.select().from(contributions).all()).toEqual([])
  const { runs } = (await (await send('GET', '/api/runs')).json()) as RunsResponse
  expect(runs).toMatchObject([{ workItemKey: null, status: 'succeeded' }])
})
