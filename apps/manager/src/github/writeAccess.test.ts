import { afterEach, expect, it, vi } from 'vitest'
import type { GitHubClient } from './client.ts'
import { writeAccess } from './writeAccess.ts'

afterEach(() => vi.restoreAllMocks())

it('counts someone as unable to write when GitHub cannot say, and logs why', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const github = { canWrite: vi.fn().mockRejectedValue(new Error('rate limited')) } as unknown as GitHubClient

  expect(await writeAccess(github).canWrite(42, 'o/r', 'octo')).toBe(false)
  expect(errors).toHaveBeenCalledOnce()
})

it('counts nobody as able to write without a GitHub client', async () => {
  expect(await writeAccess(null).canWrite(42, 'o/r', 'octo')).toBe(false)
})

it('lets a Bot move an issue without asking GitHub', async () => {
  const github = { canWrite: vi.fn() } as unknown as GitHubClient

  expect(await writeAccess(github).mayMoveIssue(42, 'o/r', { login: 'loveseat[bot]', type: 'Bot' })).toBe(true)
  expect(github.canWrite).not.toHaveBeenCalled()
})
