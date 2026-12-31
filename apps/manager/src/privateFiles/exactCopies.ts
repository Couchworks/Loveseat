import type { GitHubClient, RepoRef, TreeEntry } from '../github/client.ts'

export type PrivateFile = { path: string; blobSha: string }

/** A private file found unchanged in a commit of the branch, at `path`. */
export type ExactCopy = { privatePath: string; branch: string; commit: string; path: string }

type TreeReader = Pick<GitHubClient, 'branchCommits' | 'tree'>

const treesAtOnce = 4

/**
 * Every blob below the tree. GitHub cuts a large recursive listing short, so then it walks the subtrees one by one,
 * skipping those in `seen`: their blobs were looked at already. A folder too large to list even alone fails the check.
 */
async function blobsOf(github: TreeReader, repo: RepoRef, sha: string, seen: Set<string>, prefix = '') {
  const { entries, truncated } = await github.tree(repo, sha, true)
  const atPath = (entry: TreeEntry) => ({ ...entry, path: prefix + entry.path })
  if (!truncated) return entries.filter((entry) => entry.type === 'blob').map(atPath)
  const { entries: top, truncated: cutShort } = await github.tree(repo, sha, false)
  if (cutShort) throw new Error(`GitHub listed tree \`${sha.slice(0, 7)}\` only in part`)
  const blobs = top.filter((entry) => entry.type === 'blob').map(atPath)
  for (const entry of top) {
    if (entry.type !== 'tree' || seen.has(entry.sha)) continue
    seen.add(entry.sha)
    blobs.push(...(await blobsOf(github, repo, entry.sha, seen, `${prefix}${entry.path}/`)))
  }
  return blobs
}

async function inBatches<T, R>(items: T[], size: number, work: (item: T) => Promise<R>) {
  const results: R[] = []
  for (let at = 0; at < items.length; at += size)
    results.push(...(await Promise.all(items.slice(at, at + size).map(work))))
  return results
}

/**
 * Finds the private files committed unchanged to a branch: in any commit it has that the default branch hasn't, so
 * a file added and removed again still counts. A blob the default branch's head also has matches by accident, as an
 * empty file would, so neither counts. Submodules are another repository's, and are skipped.
 */
export function exactCopyFinder(github: TreeReader, repo: RepoRef, files: PrivateFile[]) {
  const pathsBySha = new Map<string, string[]>()
  for (const file of files) pathsBySha.set(file.blobSha, [...(pathsBySha.get(file.blobSha) ?? []), file.path])
  const defaultBlobs = new Map<string, Promise<Set<string>>>()
  const defaultBlobsOf = (tree: string) => {
    if (!defaultBlobs.has(tree)) {
      defaultBlobs.set(
        tree,
        blobsOf(github, repo, tree, new Set()).then((blobs) => new Set(blobs.map((b) => b.sha))),
      )
    }
    return defaultBlobs.get(tree)!
  }

  /** Each private file once per path it was found at, in the first commit it was there; none for a missing branch. */
  return async function copiesOn(branch: string): Promise<ExactCopy[]> {
    const found = await github.branchCommits(repo, branch)
    if (!found) return []
    const onDefault = await defaultBlobsOf(found.defaultTree)
    const seen = new Set<string>()
    const commits = found.commits.filter(({ tree }) => !seen.has(tree) && seen.add(tree))
    const blobsByCommit = await inBatches(commits, treesAtOnce, (commit) => blobsOf(github, repo, commit.tree, seen))
    const copies = new Map<string, ExactCopy>()
    blobsByCommit.forEach((blobs, at) => {
      for (const blob of blobs) {
        if (onDefault.has(blob.sha)) continue
        for (const privatePath of pathsBySha.get(blob.sha) ?? []) {
          const key = `${privatePath}\0${blob.path}`
          if (!copies.has(key)) copies.set(key, { privatePath, branch, commit: commits[at].sha, path: blob.path })
        }
      }
    })
    return [...copies.values()]
  }
}
