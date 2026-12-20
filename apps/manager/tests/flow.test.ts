import type { WorkItemResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { playOf } from '../../../worker/stub/play.mjs'
import type { ContainerSpec } from '../src/executor/docker.ts'
import { connectAgent, deliver, labeled, setUpProject, textOf } from './agent.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

it('takes a labelled issue on the full Track through every Phase to done, with both Gates approved', async () => {
  let agentWork = async (_spec: ContainerSpec) => {}
  const docker = fakeDocker((spec) => ({ lines: fixtureLines, hold: agentWork(spec) }))
  const github = fakeGitHub()
  const { app, services } = testApp({}, docker.client, github.client)
  // Each container plays the stub worker's part against /mcp, as the stub image does.
  agentWork = async (spec) => {
    const agent = await connectAgent(app, spec.env.LOVESEAT_RUN_TOKEN)
    const play = playOf(textOf(await agent.callTool({ name: 'read_work_item' })), { LOVESEAT_STUB_TRACK: 'full' })
    const answer = await agent.callTool({ name: play.tool, arguments: play.input })
    if (answer.isError) throw new Error(textOf(answer))
  }
  const { send } = await signIn(app)
  await setUpProject(app, send)
  const read = async () => (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  const decide = async (decision: string) => {
    expect((await send('POST', `/api/work-items/WEB-1/${decision}`)).status).toBe(200)
    await services.idle()
  }

  await deliver(app, 'issues', labeled())
  await services.idle()
  expect((await read()).workItem).toMatchObject({ phase: 'spec', status: 'waiting_gate', track: 'full' })
  await decide('approve')
  expect((await read()).workItem).toMatchObject({ phase: 'plan', status: 'waiting_gate' })
  await decide('approve')
  expect((await read()).workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })
  await decide('accept')

  const done = await read()
  expect(done.workItem).toMatchObject({ status: 'done', pullRequest: { number: 1, merged: true } })
  expect(done.phaseRuns.map(({ phase, status }) => `${phase} ${status}`)).toEqual([
    'triage done',
    'spec done',
    'plan done',
    'implement done',
    'review done',
    'implement done',
    'review done',
    'integrate skipped',
    'showcase skipped',
    'validate done',
  ])
  expect(done.runs.map((run) => run.role).reverse()).toEqual([
    'Triager',
    'Lead',
    'Simplest Planner',
    'Robust Planner',
    'Experience Planner',
    'Lead',
    'Builder',
    'Correctness Reviewer',
    'Standards Reviewer',
    'Lead',
    'Builder',
    'Correctness Reviewer',
    'Standards Reviewer',
    'Lead',
  ])
  expect(done.findings.map(({ loop, decision }) => `${loop} ${decision}`)).toEqual([
    '0 fix',
    '0 fix',
    '1 dismiss',
    '1 dismiss',
  ])
  expect(github.merges).toMatchObject([{ repo: 'octo-org/web', number: 1 }])
  const reports = github.comments.filter((comment) => comment.body.startsWith('### Loveseat · WEB-1'))
  expect(reports).toHaveLength(1)
  expect(reports[0].body).toContain(
    '| Showcase | ⏭️ skipped: Loveseat has no artifacts Worker (ARTIFACTS_URL and ARTIFACTS_SIGNING_SECRET), so it can keep no screenshots. |',
  )
})
