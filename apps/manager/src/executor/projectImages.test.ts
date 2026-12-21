import { expect, it } from 'vitest'
import { fakeDocker, type BuildScript } from '../../tests/fakeDocker.ts'
import { loadConfig } from '../config.ts'
import type { ImageBuild } from './docker.ts'
import { createProjectImages, type ImageRequest } from './projectImages.ts'

const dockerfile = 'ARG LOVESEAT_WORKER\nFROM ${LOVESEAT_WORKER}\nUSER root\nRUN apt-get install -y dotnet\n'
const tag = 'loveseat-project-web-claude'

function setUp(build?: (b: ImageBuild) => BuildScript, timeoutMs?: number) {
  const docker = fakeDocker(undefined, { build })
  const config = loadConfig({ NODE_ENV: 'test' })
  const tracked: Promise<void>[] = []
  const images = createProjectImages({ docker: docker.client, config, track: (work) => tracked.push(work), timeoutMs })
  const said: string[] = []
  const request = (overrides: Partial<ImageRequest> = {}) =>
    images.imageFor({
      projectKey: 'WEB',
      vendor: 'claude',
      dockerfile,
      say: (text) => said.push(text),
      signal: new AbortController().signal,
      ...overrides,
    })
  return { docker, said, request, settled: () => Promise.allSettled(tracked) }
}

const held = () => {
  let release = () => {}
  const hold = new Promise<void>((resolve) => (release = resolve))
  return { hold, release }
}

it('builds the image on the worker image once, then reuses it', async () => {
  const { docker, said, request } = setUp()

  expect(await request()).toBe('sha256:build-1')
  expect(docker.builds).toHaveLength(1)
  expect(docker.builds[0]).toMatchObject({
    tag,
    buildArgs: { LOVESEAT_WORKER: 'loveseat-worker-claude' },
    labels: {
      'loveseat.project-image': expect.stringMatching(/^[0-9a-f]{64}@sha256:loveseat-worker-claude$/),
      'loveseat.project': 'WEB',
    },
  })
  expect(docker.builds[0].dockerfile.endsWith('\nUSER worker\n')).toBe(true)
  expect(said).toEqual([
    "Building the Project's image from .loveseat/Dockerfile…",
    expect.stringMatching(/^Built the Project's image in \d+ s\.$/),
  ])

  said.length = 0
  expect(await request()).toBe('sha256:build-1')
  expect(docker.builds).toHaveLength(1)
  expect(said).toEqual([`Using the Project's image ${tag}.`])
})

it('rebuilds after the Dockerfile or the worker image changes', async () => {
  const { docker, request } = setUp()
  await request()

  await request({ dockerfile: `${dockerfile}RUN echo again\n` })
  expect(docker.builds).toHaveLength(2)

  docker.images.set('loveseat-worker-claude', { id: 'sha256:rebuilt', labels: {}, user: 'worker' })
  await request({ dockerfile: `${dockerfile}RUN echo again\n` })
  expect(docker.builds).toHaveLength(3)
})

it('shares one build between Runs that need the same image at once', async () => {
  const { docker, request } = setUp()

  expect(await Promise.all([request(), request()])).toEqual(['sha256:build-1', 'sha256:build-1'])
  expect(docker.builds).toHaveLength(1)
})

it('fails with one line of Docker’s error and puts the tail of the output in the transcript', async () => {
  const output = Array.from({ length: 250 }, (_, index) => `line ${index + 1}`)
  const error = `The command '/bin/sh -c apt-get install -y dotnet'\nreturned a non-zero code: 100 ${'x'.repeat(400)}`
  const { said, request } = setUp(() => ({ output, error }))

  const failure = await request().catch((caught: Error) => caught.message)
  expect(failure).toMatch(/^The Project's image failed to build from \.loveseat\/Dockerfile: The command '/)
  expect(failure).not.toContain('\n')
  expect(failure.length).toBeLessThanOrEqual(
    "The Project's image failed to build from .loveseat/Dockerfile: ".length + 300,
  )
  const transcript = said[1].split('\n')
  expect(transcript[0]).toBe('Build output, last 200 lines:')
  expect(transcript).toHaveLength(201)
  expect(transcript.at(-1)).toBe('line 250')
})

it('fails a build that runs past its time limit', async () => {
  const { request } = setUp(() => ({ hold: new Promise<void>(() => {}) }), 10)

  await expect(request()).rejects.toThrow(
    "The Project's image took longer than 20 minutes to build from .loveseat/Dockerfile.",
  )
})

it('rejects a built image that does not run as worker', async () => {
  const { request } = setUp(() => ({ user: 'root' }))

  await expect(request()).rejects.toThrow("doesn't end as USER worker")
})

it('builds nothing from a Dockerfile whose final stage is not the worker image', async () => {
  const { docker, request } = setUp()

  await expect(request({ dockerfile: 'FROM ubuntu:24.04\nRUN apt-get update\n' })).rejects.toThrow(
    '.loveseat/Dockerfile must build its final stage FROM ${LOVESEAT_WORKER}',
  )
  expect(docker.builds).toHaveLength(0)
})

it('lets a cancelled Run stop waiting while the build carries on for the others', async () => {
  for (const error of [undefined, 'boom']) {
    const { hold, release } = held()
    const { docker, request, settled } = setUp(() => ({ hold, error }))
    const cancel = new AbortController()
    const cancelledSaid: string[] = []
    const cancelled = request({ signal: cancel.signal, say: (text) => cancelledSaid.push(text) })
    const other = request().then(
      () => 'built',
      () => 'failed',
    )

    await new Promise((resolve) => setTimeout(resolve, 0))
    cancel.abort()
    await expect(cancelled).rejects.toThrow()
    release()
    expect(await other).toBe(error ? 'failed' : 'built')
    await settled()
    expect(cancelledSaid).toEqual(["Building the Project's image from .loveseat/Dockerfile…"])
    expect(docker.builds).toHaveLength(1)
  }
})

it('reuses the image a cancelled Run stopped waiting for', async () => {
  const { hold, release } = held()
  const { docker, request, settled } = setUp(() => ({ hold }))
  const cancel = new AbortController()
  const cancelled = request({ signal: cancel.signal })

  await new Promise((resolve) => setTimeout(resolve, 0))
  cancel.abort()
  await expect(cancelled).rejects.toThrow()
  release()
  await settled()

  expect(await request()).toBe('sha256:build-1')
  expect(docker.builds).toHaveLength(1)
})
