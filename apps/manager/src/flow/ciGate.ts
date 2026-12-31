import type { GitHubClient, RepoRef } from '../github/client.ts'
import { FlowRefused } from './context.ts'

async function headChecks(github: GitHubClient, ref: RepoRef, prNumber: number) {
  const { headSha } = await github.pullRequest(ref, prNumber)
  return { headSha, checks: await github.commitChecks(ref, headSha) }
}

/** The pull request's head, once its checks passed or it has none; a refusal naming the checks otherwise. */
export async function greenHead(github: GitHubClient, ref: RepoRef, prNumber: number) {
  const pullRequest = `${ref.repo}#${prNumber}`
  const { headSha, checks } = await headChecks(github, ref, prNumber).catch((error: Error) => {
    throw new FlowRefused(`Loveseat could not read the checks of ${pullRequest}, so it did not merge: ${error.message}`)
  })
  if (checks.state === 'failed') {
    throw new FlowRefused(
      `The checks of ${pullRequest} failed: ${checks.failed.join(', ')}. Send it back to Implement to fix them.`,
    )
  }
  if (checks.state === 'pending') {
    throw new FlowRefused(
      `The checks of ${pullRequest} still run: ${checks.pending.join(', ')}. Accept it once they pass.`,
    )
  }
  return headSha
}
