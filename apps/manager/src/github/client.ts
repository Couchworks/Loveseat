import type { Installation } from '@sofa-lite/shared'

export type IssueRef = { installationId: number; repo: string; issueNumber: number }

export type GitHubClient = {
  listInstallations(): Promise<Installation[]>
  /** An installation token that reaches only `repo`. */
  repoToken(installationId: number, repo: string): Promise<string>
  createComment(issue: IssueRef, body: string): Promise<number>
  updateComment(issue: IssueRef, commentId: number, body: string): Promise<void>
}
