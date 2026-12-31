import { expect, it } from 'vitest'
import { combineChecks, needing, type CheckRunFacts } from './commitChecks.ts'

const run = (
  id: number,
  name: string,
  conclusion: string | null,
  status = 'completed',
  suiteId = 1,
): CheckRunFacts => ({
  id,
  suiteId,
  name,
  status,
  conclusion,
})

it('has none without check runs or statuses', () => {
  expect(combineChecks([], [])).toEqual({ state: 'none', pending: [], failed: [] })
})

it('passes on success, neutral and skipped check runs when there are no statuses', () => {
  const runs = [run(1, 'test', 'success'), run(2, 'lint', 'neutral'), run(3, 'deploy', 'skipped')]
  expect(combineChecks(runs, [])).toEqual({ state: 'passed', pending: [], failed: [] })
})

it('counts only the latest run of a re-run check', () => {
  expect(combineChecks([run(5, 'test', 'success'), run(2, 'test', 'failure')], [])).toMatchObject({ state: 'passed' })
  expect(combineChecks([run(5, 'test', 'failure'), run(2, 'test', 'success')], [])).toMatchObject({ state: 'failed' })
})

it('fails on a failed check of one suite when another suite has a passing check of the same name', () => {
  const runs = [run(2, 'build', 'failure', 'completed', 1), run(5, 'build', 'success', 'completed', 2)]
  expect(combineChecks(runs, [])).toEqual({ state: 'failed', pending: [], failed: ['build'] })
})

it('names unfinished check runs and pending statuses as pending', () => {
  const runs = [run(1, 'test', null, 'in_progress'), run(2, 'lint', 'success')]
  expect(combineChecks(runs, [{ context: 'ci/build', state: 'pending' }])).toEqual({
    state: 'pending',
    pending: ['test', 'ci/build'],
    failed: [],
  })
})

it('fails on any other conclusion or a failed status, over what is pending', () => {
  const runs = [run(1, 'test', 'cancelled'), run(2, 'e2e', null, 'queued')]
  expect(
    combineChecks(runs, [
      { context: 'ci/build', state: 'error' },
      { context: 'docs', state: 'success' },
    ]),
  ).toEqual({ state: 'failed', pending: ['e2e'], failed: ['test', 'ci/build'] })
})

it('passes on successful statuses alone', () => {
  expect(combineChecks([], [{ context: 'ci/build', state: 'success' }])).toMatchObject({ state: 'passed' })
})

it('names the App permission to grant when GitHub answers 403', async () => {
  const forbidden = Object.assign(new Error('Resource not accessible by integration'), { status: 403 })
  await expect(needing('Checks', () => Promise.reject(forbidden))).rejects.toThrow(
    'the GitHub App may not read them. Grant it Checks: read-only, and accept the new permission on the installation.',
  )
})

it('keeps GitHub’s message when a 403 is a rate limit', async () => {
  const limited = Object.assign(new Error('API rate limit exceeded for installation ID 1.'), {
    status: 403,
    response: { headers: { 'x-ratelimit-remaining': '0' } },
  })
  await expect(needing('Checks', () => Promise.reject(limited))).rejects.toBe(limited)
})
