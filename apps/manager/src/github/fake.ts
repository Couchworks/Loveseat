import type { Installation } from '@loveseat/shared'
import { createHash } from 'node:crypto'
import type { BranchCommits, CommitChecks, GitHubClient, IssueLink, IssueRef, RepoRef, TreeEntry } from './client.ts'

export type FakeComment = IssueRef & { id: number; body: string }
export type FakeMerge = RepoRef & { number: number; title: string; sha: string }

/** An in-memory GitHub for tests and for `FAKE_GITHUB` in dev: it writes nothing anywhere. */
export function fakeGitHub(installations: Installation[] = [], log: (line: string) => void = () => {}) {
  const comments: FakeComment[] = []
  const merges: FakeMerge[] = []
  /** Pull requests not listed here merge cleanly. */
  const mergeableStates = new Map<number, string>()
  /** Pull requests not listed here have the head `head-of-<number>`. */
  const headShas = new Map<number, string>()
  /** CI by commit SHA: an Error is thrown when read, and a commit not listed has none. */
  const checks = new Map<string, CommitChecks | Error>()
  /** Logins listed here can only read; everyone else can write. */
  const readers = new Set<string>()
  /** Default-branch files by `<repo>:<path>`: an Error is thrown when read, and a missing key is no file. */
  const files = new Map<string, string | Error>()
  /** "Blocked by" links by `<repo>#<number>` of the blocked issue: an Error is thrown when read. */
  const blockers = new Map<string, IssueLink[] | Error>()
  /** Issues listed here, by `<repo>#<number>`, are closed; every other issue is open. */
  const closedIssues = new Set<string>()
  /** Branches by `<repo>:<branch>`: an Error is thrown when read, and a missing key is no branch. */
  const branches = new Map<string, BranchCommits | Error>()
  /** Git trees by SHA, as listed without `recursive`. */
  const trees = new Map<string, TreeEntry[]>()
  /** Trees whose recursive listing stops at their own entries, as GitHub's does when it is too large. */
  const truncatedTrees = new Set<string>()
  const reads = { branchCommits: 0, tree: 0 }
  let nextId = 1000

  /** Stores the tree of the files, given by path and blob SHA, and its subtrees; returns its SHA. */
  function putTree(files: Record<string, string>): string {
    const entries: TreeEntry[] = []
    const folders = new Map<string, Record<string, string>>()
    for (const [path, sha] of Object.entries(files)) {
      const [name, ...rest] = path.split('/')
      if (rest.length === 0) entries.push({ path: name, type: 'blob', sha })
      else folders.set(name, { ...folders.get(name), [rest.join('/')]: sha })
    }
    for (const [name, inside] of folders) entries.push({ path: name, type: 'tree', sha: putTree(inside) })
    const sha = createHash('sha1').update(JSON.stringify(entries)).digest('hex')
    trees.set(sha, entries)
    return sha
  }

  function listTree(sha: string, prefix = ''): TreeEntry[] {
    const entries = trees.get(sha)
    if (!entries) throw new Error(`no tree ${sha}`)
    return entries.flatMap((entry) => {
      const path = prefix + entry.path
      return entry.type === 'tree' ? [{ ...entry, path }, ...listTree(entry.sha, `${path}/`)] : [{ ...entry, path }]
    })
  }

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
    squashMerge: async (ref, number, title, sha) => {
      if (sha !== (headShas.get(number) ?? `head-of-${number}`)) {
        throw new Error('Head branch was modified. Review and try the merge again.')
      }
      merges.push({ ...ref, number, title, sha })
      log(`squash-merged ${ref.repo}#${number}: ${title}`)
    },
    commitChecks: async (_repo, sha) => {
      const known = checks.get(sha) ?? { state: 'none', pending: [], failed: [] }
      if (known instanceof Error) throw known
      return known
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
    branchCommits: async ({ repo }, branch) => {
      reads.branchCommits++
      const commits = branches.get(`${repo}:${branch}`) ?? null
      if (commits instanceof Error) throw commits
      return commits
    },
    tree: async (_repo, sha, recursive) => {
      reads.tree++
      const entries = trees.get(sha)
      if (!entries) throw new Error(`no tree ${sha}`)
      if (!recursive) return { entries, truncated: false }
      return truncatedTrees.has(sha) ? { entries, truncated: true } : { entries: listTree(sha), truncated: false }
    },
  }
  return {
    client,
    comments,
    merges,
    mergeableStates,
    headShas,
    checks,
    readers,
    files,
    blockers,
    closedIssues,
    branches,
    trees,
    truncatedTrees,
    reads,
    putTree,
  }
}
