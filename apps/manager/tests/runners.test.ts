import type { RunnerResponse } from '@sofa-lite/shared'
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
  const volumeOf = (command: string | null) => command?.match(/-v (sofa-lite-claude-[\w-]+):/)?.[1]
  const volume = volumeOf(first.signInCommand)!

  expect(volume).toMatch(/^sofa-lite-claude-[0-9a-f]{8}$/)
  expect(volume).not.toBe(`sofa-lite-claude-${first.id}`)
  expect(volumeOf(second.signInCommand)).not.toBe(volume)

  expect((await send('DELETE', `/api/runners/${first.id}`)).status).toBe(200)
  expect(docker.removedVolumes).toEqual([volume])
})
