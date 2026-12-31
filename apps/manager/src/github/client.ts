import type { Installation } from '@loveseat/shared'

export type RepoRef = { installationId: number; repo: string }
export type IssueRef = RepoRef & { issueNumber: number }

/** GitHub's `mergeable_state`: `clean` merges as is; `dirty` conflicts; `unknown` is still being computed. */
export type PullRequestFacts = { url: string; mergeableState: string; merged: boolean; headSha: string }

/** `text` is null when the file isn't text. */
export type FolderFile = { name: string; text: string | null }

export type IssueLink = { repo: string; number: number }

/** `commits` are the branch's commits that aren't on the default branch, oldest first, with their trees. */
export type BranchCommits = { commits: { sha: string; tree: string }[]; defaultTree: string }

/** `type` is `commit` for a submodule. */
export type TreeEntry = { path: string; type: 'blob' | 'tree' | 'commit'; sha: string }

/** `truncated` when GitHub cut a recursive listing short. */
export type GitTree = { entries: TreeEntry[]; truncated: boolean }

/** The commit's CI: `none` when it has no check runs or statuses at all. `pending` and `failed` name the checks. */
export type CommitChecks = { state: 'passed' | 'pending' | 'failed' | 'none'; pending: string[]; failed: string[] }

export type GitHubClient = {
  /** The issues the issue is marked "blocked by" that are still open. Throws when GitHub can't say. */
  openBlockers(issue: IssueRef): Promise<IssueLink[]>
  /** The issues the issue blocks, open or closed. Throws when GitHub can't say. */
  blockedIssues(issue: IssueRef): Promise<IssueLink[]>
  listInstallations(): Promise<Installation[]>
  /** An installation token that reaches only `repo`. */
  repoToken(installationId: number, repo: string): Promise<string>
  createComment(issue: IssueRef, body: string): Promise<number>
  updateComment(issue: IssueRef, commentId: number, body: string): Promise<void>
  pullRequest(repo: RepoRef, number: number): Promise<PullRequestFacts>
  /** GitHub refuses the merge when the head is no longer `sha`. */
  squashMerge(repo: RepoRef, number: number, title: string, sha: string): Promise<void>
  /** Throws when GitHub can't say, naming the App permission it lacks when that is why. */
  commitChecks(repo: RepoRef, sha: string): Promise<CommitChecks>
  /** Whether `login` has admin, maintain or write permission on the repo. Throws when GitHub can't say. */
  canWrite(repo: RepoRef, login: string): Promise<boolean>
  /** The file's text on the default branch, or null when GitHub answers 404. */
  defaultBranchFile(repo: RepoRef, path: string): Promise<string | null>
  /** The files right in the folder on the default branch; none when there is no such folder. */
  defaultBranchFolder(repo: RepoRef, path: string): Promise<FolderFile[]>
  /** The names of the folders right in the folder on the default branch; none when there is no such folder. */
  defaultBranchSubfolders(repo: RepoRef, path: string): Promise<string[]>
  /** Null when there is no such branch. */
  branchCommits(repo: RepoRef, branch: string): Promise<BranchCommits | null>
  /** With `recursive`, every entry below the tree, as far as GitHub lists them. */
  tree(repo: RepoRef, sha: string, recursive: boolean): Promise<GitTree>
}
