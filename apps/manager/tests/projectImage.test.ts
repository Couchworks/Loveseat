import type { WorkItemResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { listEvents } from '../src/runs/store.ts'
import { deliver, labeled, repo, setUpProject } from './agent.ts'
import { fakeDocker, type BuildScript } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

const dockerfile = 'ARG LOVESEAT_WORKER\nFROM ${LOVESEAT_WORKER}\nUSER root\nRUN apt-get install -y dotnet\n'

async function setUp(file: string | Error | null, build?: () => BuildScript) {
  const github = fakeGitHub()
  if (file !== null) github.files.set(`${repo}:.loveseat/Dockerfile`, file)
  const docker = fakeDocker(undefined, { build })
  const { app, db, services } = testApp({}, docker.client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  const read = async () => (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  const transcript = (runId: number) => listEvents(db, runId).map((event) => event.entry)
  return { docker, services, send, read, transcript }
}

it('starts a Run of a Project without a .loveseat/Dockerfile on the standard image', async () => {
  const { docker, services, read, transcript } = await setUp(null)
  await services.idle()

  expect(docker.started[0].image).toBe('loveseat-worker-claude')
  expect(docker.builds).toHaveLength(0)
  expect(transcript((await read()).runs[0].id)[0]).not.toMatchObject({ kind: 'system' })
})

it('starts a Run on the image built from the Project’s .loveseat/Dockerfile', async () => {
  const { docker, services, read, transcript } = await setUp(dockerfile)
  await services.idle()

  expect(docker.started[0].image).toBe('sha256:build-1')
  expect(transcript((await read()).runs[0].id).slice(0, 2)).toEqual([
    { kind: 'system', text: "Building the Project's image from .loveseat/Dockerfile…" },
    { kind: 'system', text: expect.stringMatching(/^Built the Project's image in /) },
  ])
})

it('fails the Run and its Phase when the image fails to build, starting no container', async () => {
  const { docker, services, read } = await setUp(dockerfile, () => ({
    output: ['Step 1/4 : ARG LOVESEAT_WORKER'],
    error: "The command '/bin/sh -c apt-get install -y dotnet' returned a non-zero code: 100",
  }))
  await services.idle()

  const error =
    "The Project's image failed to build from .loveseat/Dockerfile: The command '/bin/sh -c apt-get install -y dotnet' returned a non-zero code: 100"
  const { runs, workItem } = await read()
  expect(runs[0]).toMatchObject({ status: 'failed', error })
  expect(workItem).toMatchObject({ status: 'failed', waitReason: `Run 1 of the Triager failed: ${error}` })
  expect(docker.started).toHaveLength(0)
})

it('cancels a Run at once while its image builds, starting no container', async () => {
  let release = () => {}
  const hold = new Promise<void>((resolve) => (release = resolve))
  const { docker, services, send, read } = await setUp(dockerfile, () => ({ hold }))
  while (docker.builds.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
  const runId = (await read()).runs[0].id

  expect((await send('POST', `/api/runs/${runId}/cancel`)).status).toBe(200)
  expect((await read()).runs[0]).toMatchObject({ status: 'cancelled', error: null })
  release()
  await services.idle()
  expect(docker.started).toHaveLength(0)
  expect((await read()).workItem.waitReason).toBe(`Run ${runId} of the Triager cancelled.`)
})

it('fails the Run when GitHub cannot say whether the Dockerfile exists', async () => {
  const { docker, services, read } = await setUp(new Error('Bad credentials'))
  await services.idle()

  expect((await read()).runs[0]).toMatchObject({
    status: 'failed',
    error: `Couldn't read .loveseat/Dockerfile from ${repo}'s default branch: Bad credentials`,
  })
  expect(docker.started).toHaveLength(0)
})
