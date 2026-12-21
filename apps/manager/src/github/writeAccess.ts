import type { GitHubClient } from './client.ts'

type Actor = { login: string; type?: string } | null | undefined

/** Who may move a Work Item from GitHub. Anything that can't be confirmed counts as no write access. */
export function writeAccess(github: GitHubClient | null) {
  const canWrite = async (installationId: number | undefined, repo: string, login: string) => {
    if (!github || installationId === undefined) return false
    try {
      return await github.canWrite({ installationId, repo }, login)
    } catch (error) {
      console.error(`GitHub: could not check whether ${login} can write to ${repo}, so ignoring them:`, error)
      return false
    }
  }

  return {
    canWrite,
    // Only an App a repo admin installed with Issues: write can label, edit, close or reopen an issue,
    // and Loveseat's own App closes issues when it squash-merges.
    mayMoveIssue: async (installationId: number | undefined, repo: string, sender: Actor) =>
      sender?.type === 'Bot' || (!!sender && (await canWrite(installationId, repo, sender.login))),
  }
}
