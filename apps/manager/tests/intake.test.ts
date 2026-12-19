import type { WorkItemResponse } from '@sofa-lite/shared'
import { expect, it } from 'vitest'
import { deliver, labeled, setUpProject } from './agent.ts'
import { fakeDocker } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

it('fails the Phase of a Run that exits without finish or ask, says so in the Report, and retries it', async () => {
  const github = fakeGitHub()
  const docker = fakeDocker()
  const { app, services } = testApp({}, docker.client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)

  await deliver(app, 'issues', labeled())
  await services.idle()

  const read = async () => (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  const failed = await read()
  expect(failed.runs[0]).toMatchObject({ role: 'Triager', status: 'failed', model: 'haiku' })
  expect(failed.workItem).toMatchObject({
    phase: 'triage',
    status: 'failed',
    waitReason: 'Run 1 of the Triager failed: The Run ended without calling finish or ask.',
  })
  expect(github.comments[0].body).toContain('❌ failed')

  expect((await send('POST', '/api/work-items/WEB-1/retry')).status).toBe(200)
  await services.idle()
  expect((await read()).runs.map((run) => run.role)).toEqual(['Triager', 'Triager'])
  expect(docker.started).toHaveLength(2)
})
