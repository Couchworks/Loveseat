import type { RunStatus } from '@loveseat/shared'
import type { Kit } from './kit'
import { runnerIds } from './runners'

const prompts = [
  'Upgrade Vite and fix what breaks.',
  'Find why the product images load twice and fix it.',
  'Write a test for the cart store’s remove action.',
  'Summarise the open issues labelled `bug` by area.',
  'Rename `getCart` to `cartOf` across the repository.',
  'Check the docs build for broken links.',
]
const repos = ['acme/storefront', 'acme/docs', 'acme/billing']
const runners = [runnerIds.claudeKey, runnerIds.claudeSubscription, runnerIds.codexKey, runnerIds.claudeKey]

// Status by position, newest first: the latest few are live, a few failed or were cancelled, the rest succeeded.
function statusAt(at: number): RunStatus {
  if (at === 0) return 'queued'
  if (at === 1) return 'running'
  if (at % 11 === 4) return 'failed'
  if (at % 13 === 6) return 'cancelled'
  return 'succeeded'
}

/** Runs started by hand from the Runs page, with no Work Item: enough, with the Work Items' Runs, to page. */
export function standaloneRuns(kit: Kit, count: number) {
  for (let at = 0; at < count; at++) {
    const status = statusAt(at)
    kit.run({
      runnerId: runners[at % runners.length],
      repo: repos[at % repos.length],
      branch: at % 3 === 0 ? '' : `chore/sample-${at}`,
      prompt: prompts[at % prompts.length],
      status,
      ago: 2 + at * 97,
      minutes: 2 + (at % 7),
      error: status === 'failed' ? 'The Run exited with code 1: the container ran out of memory.' : null,
      summary: 'Done. The change is on the branch, and the tests pass.',
    })
  }
}
