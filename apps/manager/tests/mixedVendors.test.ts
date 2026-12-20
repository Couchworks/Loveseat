import type { ProjectResponse, RunnerResponse, WorkItemResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { playOf } from '../../../worker/stub/play.mjs'
import type { ContainerSpec } from '../src/executor/docker.ts'
import { listEvents } from '../src/runs/store.ts'
import { connectAgent, deliver, labeled, setUpProject, textOf } from './agent.ts'
import { codexFixtureLines, fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

it('takes a small-Track item to Validate with Implement on a Claude Runner and Review pinned to a Codex Runner', async () => {
  let agentWork = async (_spec: ContainerSpec) => {}
  const docker = fakeDocker((spec) => ({
    lines: spec.env.LOVESEAT_VENDOR === 'codex' ? codexFixtureLines : fixtureLines,
    hold: agentWork(spec),
  }))
  const { app, db, services } = testApp(
    { WORKER_IMAGE_CLAUDE: 'stub-claude', WORKER_IMAGE_CODEX: 'stub-codex' },
    docker.client,
    fakeGitHub().client,
  )
  agentWork = async (spec) => {
    const agent = await connectAgent(app, spec.env.LOVESEAT_RUN_TOKEN)
    const play = playOf(textOf(await agent.callTool({ name: 'read_work_item' })), spec.env)
    const answer = await agent.callTool({ name: play.tool, arguments: play.input })
    if (answer.isError) throw new Error(textOf(answer))
  }
  const { send } = await signIn(app)
  await setUpProject(app, send)
  const codex = (
    (await (
      await send('POST', '/api/runners', {
        name: 'Codex',
        vendor: 'codex',
        authKind: 'api_key',
        apiKey: 'sk-proj-test',
        concurrency: 2,
      })
    ).json()) as RunnerResponse
  ).runner
  const pinned = await send('PATCH', '/api/projects/WEB', { phaseRunners: { review: codex.id } })
  expect(((await pinned.json()) as ProjectResponse).project.phaseRunners).toEqual({ review: codex.id })

  await deliver(app, 'issues', labeled())
  await services.idle()

  const { workItem, runs } = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(workItem).toMatchObject({ track: 'small', phase: 'validate', status: 'waiting_validation' })
  expect(runs.reverse().map((run) => `${run.role} ${run.vendor} ${run.status}`)).toEqual([
    'Triager claude succeeded',
    'Builder claude succeeded',
    'Correctness Reviewer codex succeeded',
    'Standards Reviewer codex succeeded',
    'Lead codex succeeded',
    'Builder claude succeeded',
    'Correctness Reviewer codex succeeded',
    'Standards Reviewer codex succeeded',
    'Lead codex succeeded',
  ])
  expect(docker.started.map((spec) => spec.image)).toEqual(runs.map((run) => `stub-${run.vendor}`))
  const review = runs.find((run) => run.vendor === 'codex')!
  expect(review).toMatchObject({ model: 'gpt-6.3-astra', costUsd: null, inputTokens: 24500, outputTokens: 820 })
  expect(listEvents(db, review.id)[0].entry).toMatchObject({ kind: 'init', vendor: 'codex' })
})
