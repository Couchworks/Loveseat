import { expect, it } from 'vitest'
import { readSignIn } from './signIn.ts'

it("reads Claude Code's JSON status and Codex's words, and anything else as unknown", () => {
  const claude = (status: object) => readSignIn('claude', 0, JSON.stringify(status, null, 2))
  expect(claude({ loggedIn: true, authMethod: 'claude.ai', loginExpiresAt: '2027-01-02T00:00:00.000Z' })).toEqual({
    state: 'signed_in',
    expiresAt: '2027-01-02T00:00:00.000Z',
  })
  expect(claude({ loggedIn: false, authMethod: 'none', loginExpiresAt: null })).toEqual({
    state: 'signed_out',
    expiresAt: null,
  })
  expect(readSignIn('codex', 0, 'Logged in using ChatGPT')).toEqual({ state: 'signed_in', expiresAt: null })
  expect(readSignIn('codex', 1, 'Not logged in')).toEqual({ state: 'signed_out', expiresAt: null })
  expect(readSignIn('claude', 125, 'Unable to find image')).toEqual({ state: 'unknown', expiresAt: null })
})
