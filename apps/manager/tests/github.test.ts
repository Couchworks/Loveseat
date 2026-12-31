import type { GitHubResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

const installation = {
  id: 7,
  account: 'octo-org',
  repos: ['octo-org/old', 'octo-org/web'],
  archived: ['octo-org/old'],
  public: ['octo-org/web'],
}

it('answers the stored installations at once, and reads GitHub only when asked to refresh', async () => {
  const { app } = testApp({}, undefined, fakeGitHub([installation]).client)
  const { send } = await signIn(app)
  const read = async (method: string, path: string) => (await (await send(method, path)).json()) as GitHubResponse

  expect(await read('GET', '/api/github')).toEqual({ configured: true, installations: [] })
  expect(await read('POST', '/api/github/refresh')).toEqual({ configured: true, installations: [installation] })
  expect(await read('GET', '/api/github')).toEqual({ configured: true, installations: [installation] })
})
