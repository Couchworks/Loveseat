import type { ArtifactsClient } from '../artifacts/client.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { DockerClient } from '../executor/docker.ts'
import type { GitHubClient } from '../github/client.ts'
import type { FileListings } from '../privateFiles/listings.ts'

export type IntakeContext = {
  db: Db
  config: Config
  github: GitHubClient | null
  docker: DockerClient
  listings: FileListings
  artifacts: ArtifactsClient | null
  kick: () => void
  cancel: (runId: number) => Promise<void>
}

/** GitHub being down must not stop a Work Item's state from moving on, so failures are logged, not thrown. */
export async function tryGitHub<T>(context: IntakeContext, what: string, call: (github: GitHubClient) => Promise<T>) {
  if (!context.github) return null
  try {
    return await call(context.github)
  } catch (error) {
    console.error(`GitHub: could not ${what}:`, error)
    return null
  }
}
