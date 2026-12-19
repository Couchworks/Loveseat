import type { WorkItemResponse } from '@sofa-lite/shared'
import { expect, it } from 'vitest'
import type { ContainerSpec } from '../src/executor/docker.ts'
import { connectAgent, deliver, labeled, setUpProject } from './agent.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

it('takes a labelled issue through a Run that finishes to a done Work Item', async () => {
  let agentWork = async (_spec: ContainerSpec) => {}
  const docker = fakeDocker((spec) => ({ lines: fixtureLines, hold: agentWork(spec) }))
  const github = fakeGitHub()
  const { app, services } = testApp({}, docker.client, github.client)
  agentWork = async (spec) => {
    const agent = await connectAgent(app, spec.env.SOFA_RUN_TOKEN)
    await agent.callTool({ name: 'read_work_item' })
    await agent.callTool({ name: 'finish', arguments: { summary: 'Opened a PR.', outcome: 'done' } })
  }
  const { send } = await signIn(app)
  await setUpProject(app, send)

  await deliver(app, 'issues', labeled())
  expect((await send('POST', '/api/work-items/WEB-1/runs', {})).status).toBe(201)
  await services.idle()

  const { workItem, runs, contributions } = (await (
    await send('GET', '/api/work-items/WEB-1')
  ).json()) as WorkItemResponse
  expect(workItem.state).toBe('done')
  expect(runs).toMatchObject([{ status: 'succeeded', branch: 'sofa/WEB-1' }])
  expect(contributions).toMatchObject([{ markdown: 'Opened a PR.', outcome: 'done' }])
  expect(docker.started[0].env).toMatchObject({
    GH_TOKEN: 'ghs_fake_42_octo-org_web',
    SOFA_MCP_URL: 'http://host.docker.internal:3000/mcp',
  })
  expect(docker.started[0].env.SOFA_PROMPT).toContain('sofa/WEB-1')
  expect(github.comments.filter((comment) => comment.body.startsWith('### Sofa Lite · WEB-1'))).toHaveLength(1)
})

it('fails a Run that exits without finish or ask, and says so in the Report', async () => {
  const github = fakeGitHub()
  const { app, services } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())

  await send('POST', '/api/work-items/WEB-1/runs', {})
  await services.idle()

  const { workItem, runs } = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(runs[0]).toMatchObject({ status: 'failed', error: 'The Run ended without calling finish or ask.' })
  expect(workItem.state).toBe('open')
  expect(github.comments[0].body).toMatch(/failed: The Run ended without calling finish or ask/)
})
