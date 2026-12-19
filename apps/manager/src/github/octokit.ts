import { App } from '@octokit/app'
import type { GitHubClient } from './client.ts'

const split = (repo: string) => {
  const [owner, name] = repo.split('/')
  return { owner, repo: name }
}

export function octokitClient({ appId, privateKey }: { appId: string; privateKey: string }): GitHubClient {
  const app = new App({ appId, privateKey })

  return {
    async listInstallations() {
      const found = []
      for await (const { installation } of app.eachInstallation.iterator()) {
        const repos: string[] = []
        for await (const { repository } of app.eachRepository.iterator({ installationId: installation.id })) {
          repos.push(repository.full_name)
        }
        const account = installation.account && 'login' in installation.account ? installation.account.login : ''
        found.push({ id: installation.id, account, repos: repos.sort() })
      }
      return found
    },

    async repoToken(installationId, repo) {
      const { data } = await app.octokit.request('POST /app/installations/{installation_id}/access_tokens', {
        installation_id: installationId,
        repositories: [split(repo).repo],
      })
      return data.token
    },

    async createComment({ installationId, repo, issueNumber }, body) {
      const octokit = await app.getInstallationOctokit(installationId)
      const { data } = await octokit.request('POST /repos/{owner}/{repo}/issues/{issue_number}/comments', {
        ...split(repo),
        issue_number: issueNumber,
        body,
      })
      return Number(data.id)
    },

    async updateComment({ installationId, repo }, commentId, body) {
      const octokit = await app.getInstallationOctokit(installationId)
      await octokit.request('PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}', {
        ...split(repo),
        comment_id: commentId,
        body,
      })
    },
  }
}
