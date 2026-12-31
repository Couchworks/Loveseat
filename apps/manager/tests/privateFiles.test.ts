import type { ProjectResponse, RunnerResponse, WorkItemResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { deliver, labeled, setUpProject } from './agent.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

const filesParagraph = "This Project's private files are at `/files` (`$LOVESEAT_FILES`), read-only"

/** Project WEB, with private files on or off, whose Runs run on a signed-in subscription Runner. */
async function setUp(privateFiles: boolean) {
  const docker = fakeDocker((spec) =>
    spec.command ? { lines: [JSON.stringify({ loggedIn: true })] } : { lines: fixtureLines },
  )
  const { app, services } = testApp({}, docker.client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  const added = await send('POST', '/api/runners', { name: 'Max plan', authKind: 'subscription', concurrency: 1 })
  const { runner } = (await added.json()) as RunnerResponse
  const edited = await send('PATCH', '/api/projects/WEB', { defaultRunnerId: runner.id, privateFiles })
  const { project } = (await edited.json()) as ProjectResponse
  const signInVolume = { name: runner.signInCommand!.split(' ')[5].split(':')[0], target: '/claude', readOnly: false }
  const startWorkItem = async () => {
    await deliver(app, 'issues', labeled())
    await services.idle()
  }
  const runs = () => docker.started.filter((spec) => !spec.command)
  return { docker, services, send, runner, project, signInVolume, startWorkItem, runs }
}

it('mounts the Project’s private files read-only at /files beside the Runner’s sign-in volume', async () => {
  const { project, signInVolume, startWorkItem, runs } = await setUp(true)
  await startWorkItem()

  expect(runs()[0].volumes).toEqual([signInVolume, { name: project.files!.volume, target: '/files', readOnly: true }])
  expect(runs()[0].env.LOVESEAT_FILES).toBe('/files')
})

it('mounts no files for a Project without them, nor for a Run started by hand', async () => {
  const { services, send, runner, signInVolume, startWorkItem, runs } = await setUp(false)
  await startWorkItem()
  await send('PATCH', '/api/projects/WEB', { privateFiles: true })
  await send('POST', '/api/runs', { runnerId: runner.id, repo: 'octo-org/web', branch: '', prompt: 'Hi', model: 'm' })
  await services.idle()

  expect(runs()).toHaveLength(2)
  for (const run of runs()) {
    expect(run.volumes).toEqual([signInVolume])
    expect(run.env).not.toHaveProperty('LOVESEAT_FILES')
  }
})

it('fails the Run, starting no container, when the Project’s volume is gone from Docker', async () => {
  const { docker, send, project, startWorkItem, runs } = await setUp(true)
  docker.volumes.delete(project.files!.volume)
  await startWorkItem()

  const {
    runs: [run],
  } = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(run).toMatchObject({
    status: 'failed',
    error: `Project \`WEB\`'s private files volume \`${project.files!.volume}\` is missing on the Docker host. Turn Private files off and on again on the Project page to make a new one, fill it, then Retry.`,
  })
  expect(runs()).toEqual([])
})

it('tells the Agent about the private files only when the Project has them', async () => {
  for (const privateFiles of [true, false]) {
    const { startWorkItem, runs } = await setUp(privateFiles)
    await startWorkItem()

    expect(runs()[0].env.LOVESEAT_PROMPT.includes(filesParagraph)).toBe(privateFiles)
  }
})
