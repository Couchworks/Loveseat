import type { Installation } from '@sofa-lite/shared'
import type { GitHubClient, IssueRef } from '../src/github/client.ts'

export type FakeComment = IssueRef & { id: number; body: string }

export function fakeGitHub(installations: Installation[] = []) {
  const comments: FakeComment[] = []
  let nextId = 1000
  const client: GitHubClient = {
    listInstallations: async () => installations,
    repoToken: async (installationId, repo) => `ghs_fake_${installationId}_${repo.replace('/', '_')}`,
    createComment: async (issue, body) => {
      const id = nextId++
      comments.push({ ...issue, id, body })
      return id
    },
    updateComment: async (_issue, commentId, body) => {
      const comment = comments.find((known) => known.id === commentId)
      if (!comment) throw new Error(`no comment ${commentId}`)
      comment.body = body
    },
  }
  return { client, comments }
}
