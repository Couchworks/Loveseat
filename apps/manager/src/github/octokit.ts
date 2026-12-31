import { App } from '@octokit/app'
import type { GitHubClient, TreeEntry } from './client.ts'
import { combineChecks, needing } from './commitChecks.ts'
import { linkOf } from './issueLinks.ts'

// GitHub computes mergeability in the background, so a fresh pull request says `unknown` for a moment.
const mergeabilityTries = 4
const mergeabilityWaitMs = 1500

// One request for the whole folder; HEAD is the default branch.
const folderQuery = `query ($owner: String!, $repo: String!, $folder: String!) {
  repository(owner: $owner, name: $repo) {
    object(expression: $folder) {
      ... on Tree { entries { name object { __typename ... on Blob { text } } } }
    }
  }
}`

type FolderAnswer = {
  repository: {
    object: { entries?: { name: string; object: { __typename: string; text?: string | null } | null }[] } | null
  }
}

const split = (repo: string) => {
  const [owner, name] = repo.split('/')
  return { owner, repo: name }
}

const pageSize = 100

async function everyPage<T>(fetchPage: (page: number) => Promise<{ data: T[] }>) {
  const all: T[] = []
  for (let page = 1; ; page++) {
    const { data } = await fetchPage(page)
    all.push(...data)
    if (data.length < pageSize) return all
  }
}

export function octokitClient({ appId, privateKey }: { appId: string; privateKey: string }): GitHubClient {
  const app = new App({ appId, privateKey })

  return {
    async openBlockers({ installationId, repo, issueNumber }) {
      const octokit = await app.getInstallationOctokit(installationId)
      const blockers = await everyPage((page) =>
        octokit.request('GET /repos/{owner}/{repo}/issues/{issue_number}/dependencies/blocked_by', {
          ...split(repo),
          issue_number: issueNumber,
          per_page: pageSize,
          page,
        }),
      )
      // GitHub keeps the link after the blocker closes.
      return blockers.filter((blocker) => blocker.state === 'open').map(linkOf)
    },

    async blockedIssues({ installationId, repo, issueNumber }) {
      const octokit = await app.getInstallationOctokit(installationId)
      const blocked = await everyPage((page) =>
        octokit.request('GET /repos/{owner}/{repo}/issues/{issue_number}/dependencies/blocking', {
          ...split(repo),
          issue_number: issueNumber,
          per_page: pageSize,
          page,
        }),
      )
      return blocked.map(linkOf)
    },

    async listInstallations() {
      const all = []
      for await (const { installation } of app.eachInstallation.iterator()) all.push(installation)
      return Promise.all(
        all.map(async (installation) => {
          const repos: string[] = []
          const archived: string[] = []
          const known: string[] = []
          for await (const { repository } of app.eachRepository.iterator({ installationId: installation.id })) {
            repos.push(repository.full_name)
            if (repository.archived) archived.push(repository.full_name)
            if (!repository.private) known.push(repository.full_name)
          }
          const account = installation.account && 'login' in installation.account ? installation.account.login : ''
          return { id: installation.id, account, repos: repos.sort(), archived: archived.sort(), public: known.sort() }
        }),
      )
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

    async pullRequest({ installationId, repo }, number) {
      const octokit = await app.getInstallationOctokit(installationId)
      for (let attempt = 1; ; attempt++) {
        const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
          ...split(repo),
          pull_number: number,
        })
        const state = data.mergeable_state
        if (state !== 'unknown' || attempt === mergeabilityTries) {
          return { url: data.html_url, mergeableState: state, merged: data.merged, headSha: data.head.sha }
        }
        await new Promise((resolve) => setTimeout(resolve, mergeabilityWaitMs))
      }
    },

    async squashMerge({ installationId, repo }, number, title, sha) {
      const octokit = await app.getInstallationOctokit(installationId)
      await octokit.request('PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge', {
        ...split(repo),
        pull_number: number,
        merge_method: 'squash',
        commit_title: title,
        sha,
      })
    },

    async commitChecks({ installationId, repo }, sha) {
      const octokit = await app.getInstallationOctokit(installationId)
      const runs = await needing('Checks', () =>
        everyPage(async (page) => {
          const { data } = await octokit.request('GET /repos/{owner}/{repo}/commits/{ref}/check-runs', {
            ...split(repo),
            ref: sha,
            per_page: pageSize,
            page,
          })
          return {
            data: data.check_runs.map(({ id, check_suite, name, status, conclusion }) => ({
              id: Number(id),
              suiteId: Number(check_suite?.id ?? 0),
              name,
              status,
              conclusion,
            })),
          }
        }),
      )
      const statuses = await needing('Commit statuses', () =>
        everyPage(async (page) => {
          const { data } = await octokit.request('GET /repos/{owner}/{repo}/commits/{ref}/status', {
            ...split(repo),
            ref: sha,
            per_page: pageSize,
            page,
          })
          return { data: data.statuses }
        }),
      )
      return combineChecks(runs, statuses)
    },

    async canWrite({ installationId, repo }, login) {
      const octokit = await app.getInstallationOctokit(installationId)
      try {
        const { data } = await octokit.request('GET /repos/{owner}/{repo}/collaborators/{username}/permission', {
          ...split(repo),
          username: login,
        })
        // The legacy field reports maintain as write and triage as read.
        return data.permission === 'admin' || data.permission === 'write'
      } catch (error) {
        // GitHub's normal answer for someone who isn't a collaborator.
        if ((error as { status?: number }).status === 404) return false
        throw error
      }
    },

    async defaultBranchFile({ installationId, repo }, path) {
      const octokit = await app.getInstallationOctokit(installationId)
      try {
        // No ref, so GitHub reads the default branch.
        const { data } = await octokit.request('GET /repos/{owner}/{repo}/contents/{path}', {
          ...split(repo),
          path,
          mediaType: { format: 'raw' },
        })
        if (typeof data !== 'string') throw new Error(`${path} in ${repo} is not a file.`)
        return data
      } catch (error) {
        if ((error as { status?: number }).status === 404) return null
        throw error
      }
    },

    async defaultBranchFolder({ installationId, repo }, path) {
      const octokit = await app.getInstallationOctokit(installationId)
      const { repository } = await octokit.graphql<FolderAnswer>(folderQuery, {
        ...split(repo),
        folder: `HEAD:${path}`,
      })
      return (repository.object?.entries ?? []).flatMap(({ name, object }) =>
        object?.__typename === 'Blob' ? [{ name, text: object.text ?? null }] : [],
      )
    },

    async defaultBranchSubfolders({ installationId, repo }, path) {
      const octokit = await app.getInstallationOctokit(installationId)
      const { repository } = await octokit.graphql<FolderAnswer>(folderQuery, {
        ...split(repo),
        folder: `HEAD:${path}`,
      })
      return (repository.object?.entries ?? []).flatMap(({ name, object }) =>
        object?.__typename === 'Tree' ? [name] : [],
      )
    },

    async branchCommits({ installationId, repo }, branch) {
      const octokit = await app.getInstallationOctokit(installationId)
      const { data: repository } = await octokit.request('GET /repos/{owner}/{repo}', split(repo))
      const compare = (page: number) =>
        octokit.request('GET /repos/{owner}/{repo}/compare/{basehead}', {
          ...split(repo),
          basehead: `${repository.default_branch}...${branch}`,
          per_page: pageSize,
          page,
        })
      type Compared = Awaited<ReturnType<typeof compare>>['data']
      const treesOf = (data: Compared) =>
        data.commits.map((commit) => ({ sha: commit.sha, tree: commit.commit.tree.sha }))
      try {
        const { data: first } = await compare(1)
        const commits = treesOf(first)
        for (let page = 2; commits.length < first.total_commits; page++) {
          const { data } = await compare(page)
          if (data.commits.length === 0) {
            throw new Error(`GitHub listed only ${commits.length} of the branch's ${first.total_commits} commits`)
          }
          commits.push(...treesOf(data))
        }
        return { commits, defaultTree: first.base_commit.commit.tree.sha }
      } catch (error) {
        if ((error as { status?: number }).status === 404) return null
        throw error
      }
    },

    async tree({ installationId, repo }, sha, recursive) {
      const octokit = await app.getInstallationOctokit(installationId)
      const { data } = await octokit.request('GET /repos/{owner}/{repo}/git/trees/{tree_sha}', {
        ...split(repo),
        tree_sha: sha,
        ...(recursive && { recursive: '1' }),
      })
      const entries = data.tree.flatMap(({ path, type, sha }): TreeEntry[] =>
        path && sha && (type === 'blob' || type === 'tree' || type === 'commit') ? [{ path, type, sha }] : [],
      )
      return { entries, truncated: data.truncated }
    },
  }
}
