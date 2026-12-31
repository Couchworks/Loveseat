import type { Installation } from '@loveseat/shared'
import type { GitHubClient, IssueLink, IssueRef, RepoRef } from './client.ts'

export type FakeComment = IssueRef & { id: number; body: string }
export type FakeMerge = RepoRef & { number: number; title: string }

/** An in-memory GitHub for tests and for `FAKE_GITHUB` in dev: it writes nothing anywhere. */
export function fakeGitHub(installations: Installation[] = [], log: (line: string) => void = () => {}) {
  const comments: FakeComment[] = []
  const merges: FakeMerge[] = []
  /** Pull requests not listed here merge cleanly. */
  const mergeableStates = new Map<number, string>()
  /** Pull requests not listed here have the head `head-of-<number>`. */
  const headShas = new Map<number, string>()
  /** Logins listed here can only read; everyone else can write. */
  const readers = new Set<string>()
  /** Default-branch files by `<repo>:<path>`: an Error is thrown when read, and a missing key is no file. */
  const files = new Map<string, string | Error>()
  /** "Blocked by" links by `<repo>#<number>` of the blocked issue: an Error is thrown when read. */
  const blockers = new Map<string, IssueLink[] | Error>()
  /** Issues listed here, by `<repo>#<number>`, are closed; every other issue is open. */
  const closedIssues = new Set<string>()
  let nextId = 1000

  const client: GitHubClient = {
    openBlockers: async ({ repo, issueNumber }) => {
      const links = blockers.get(`${repo}#${issueNumber}`) ?? []
      if (links instanceof Error) throw links
      return links.filter((link) => !closedIssues.has(`${link.repo}#${link.number}`))
    },
    blockedIssues: async ({ repo, issueNumber }) =>
      [...blockers].flatMap(([key, links]) => {
        if (links instanceof Error || !links.some((link) => link.repo === repo && link.number === issueNumber))
          return []
        const at = key.lastIndexOf('#')
        return [{ repo: key.slice(0, at), number: Number(key.slice(at + 1)) }]
      }),
    listInstallations: async () => installations,
    repoToken: async (installationId, repo) => `ghs_fake_${installationId}_${repo.replace('/', '_')}`,
    createComment: async (issue, body) => {
      const id = nextId++
      comments.push({ ...issue, id, body })
      log(`comment ${id} on ${issue.repo}#${issue.issueNumber}:\n${body}`)
      return id
    },
    updateComment: async (_issue, commentId, body) => {
      const comment = comments.find((known) => known.id === commentId)
      if (!comment) throw new Error(`no comment ${commentId}`)
      comment.body = body
      log(`comment ${commentId} edited:\n${body}`)
    },
    pullRequest: async ({ repo }, number) => ({
      url: `https://github.com/${repo}/pull/${number}`,
      mergeableState: mergeableStates.get(number) ?? 'clean',
      merged: merges.some((merge) => merge.repo === repo && merge.number === number),
      headSha: headShas.get(number) ?? `head-of-${number}`,
    }),
    squashMerge: async (ref, number, title) => {
      merges.push({ ...ref, number, title })
      log(`squash-merged ${ref.repo}#${number}: ${title}`)
    },
    canWrite: async (_repo, login) => !readers.has(login),
    defaultBranchFile: async ({ repo }, path) => {
      const file = files.get(`${repo}:${path}`)
      if (file instanceof Error) throw file
      return file ?? null
    },
    defaultBranchFolder: async ({ repo }, path) => {
      const folder = `${repo}:${path}/`
      return [...files].flatMap(([key, text]) => {
        if (!key.startsWith(folder)) return []
        if (text instanceof Error) throw text
        const name = key.slice(folder.length)
        return name.includes('/') ? [] : [{ name, text }]
      })
    },
    defaultBranchSubfolders: async ({ repo }, path) => {
      const folder = `${repo}:${path}/`
      const names = [...files].flatMap(([key, text]) => {
        if (!key.startsWith(folder)) return []
        if (text instanceof Error) throw text
        const [name, ...deeper] = key.slice(folder.length).split('/')
        return deeper.length > 0 ? [name] : []
      })
      return [...new Set(names)]
    },
  }
  return { client, comments, merges, mergeableStates, headShas, readers, files, blockers, closedIssues }
}
