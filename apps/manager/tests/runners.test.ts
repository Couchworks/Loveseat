import type { RunnerResponse, RunnersResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { fakeDocker } from './fakeDocker.ts'
import { signIn, testApp } from './testApp.ts'

it('signs a subscription Runner in on its own random volume and removes only that volume on delete', async () => {
  const docker = fakeDocker()
  const { app } = testApp({}, docker.client)
  const { send } = await signIn(app)
  const add = async (name: string) =>
    (
      (await (
        await send('POST', '/api/runners', { name, authKind: 'subscription', concurrency: 1 })
      ).json()) as RunnerResponse
    ).runner

  const first = await add('First')
  const second = await add('Second')
  const volumeOf = (command: string | null) => command?.match(/-v (loveseat-claude-[\w-]+):/)?.[1]
  const volume = volumeOf(first.signInCommand)!

  expect(volume).toMatch(/^loveseat-claude-[0-9a-f]{8}$/)
  expect(volume).not.toBe(`loveseat-claude-${first.id}`)
  expect(volumeOf(second.signInCommand)).not.toBe(volume)

  expect((await send('DELETE', `/api/runners/${first.id}`)).status).toBe(200)
  expect(docker.removedVolumes).toEqual([volume])
})

it('signs a Codex subscription Runner in with a device code on its own volume, and runs it one Run at once', async () => {
  const { app } = testApp({ WORKER_IMAGE_CODEX: 'loveseat-worker-codex' })
  const { send } = await signIn(app)
  const runner = { name: 'Codex', vendor: 'codex', authKind: 'subscription' }

  expect((await send('POST', '/api/runners', { ...runner, concurrency: 2 })).status).toBe(400)
  const created = (await (await send('POST', '/api/runners', { ...runner, concurrency: 1 })).json()) as RunnerResponse
  expect(created.runner.vendor).toBe('codex')
  expect(created.runner.signInCommand).toMatch(
    /^docker run -it --rm -v loveseat-codex-[0-9a-f]{8}:\/codex loveseat-worker-codex codex login --device-auth$/,
  )
  expect((await send('PATCH', `/api/runners/${created.runner.id}`, { concurrency: 3 })).status).toBe(400)
})

it('sets and clears the site default Runner, refuses an unknown one, and clears it when the Runner is deleted', async () => {
  const { app } = testApp()
  const { send } = await signIn(app)
  const siteDefault = async () =>
    ((await (await send('GET', '/api/runners')).json()) as RunnersResponse).defaultRunnerId
  const { runner } = (await (
    await send('POST', '/api/runners', { name: 'Max', authKind: 'subscription', concurrency: 1 })
  ).json()) as RunnerResponse

  expect(await siteDefault()).toBeNull()
  expect(await (await send('PUT', '/api/runners/default', { runnerId: runner.id })).json()).toEqual({
    defaultRunnerId: runner.id,
  })
  expect(await siteDefault()).toBe(runner.id)
  expect((await send('PUT', '/api/runners/default', { runnerId: runner.id + 1 })).status).toBe(400)
  expect((await send('PUT', '/api/runners/default', { runnerId: 'x' })).status).toBe(400)

  expect((await send('DELETE', `/api/runners/${runner.id}`)).status).toBe(200)
  expect(await siteDefault()).toBeNull()
})
