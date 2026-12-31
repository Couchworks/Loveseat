import type { Config } from '../config.ts'
import type { RunRow } from '../db/schema.ts'
import type { VolumeMount } from './docker.ts'

/** `mounts` are mounted beside the Runner's sign-in volume. */
export type PreparedRun = { env: Record<string, string>; secrets: string[]; mounts: VolumeMount[] }

export type ProjectDockerfile = { projectKey: string; text: string }

export type RunHooks = {
  /** The Run's Project's `.loveseat/Dockerfile`, or null for the standard image. Runs before `prepare`. */
  projectDockerfile(run: RunRow): Promise<ProjectDockerfile | null>
  /** Runs once the Run is marked running, before its container starts. */
  prepare(run: RunRow): Promise<PreparedRun>
  /** Why a Run whose container exited cleanly still failed, or null. */
  problemWith(run: RunRow): string | null
  ended(runId: number): Promise<void>
}

export const adHocHooks = (config: Config): RunHooks => ({
  projectDockerfile: async () => null,
  prepare: async (): Promise<PreparedRun> =>
    config.githubToken
      ? { env: { GH_TOKEN: config.githubToken }, secrets: [config.githubToken], mounts: [] }
      : { env: {}, secrets: [], mounts: [] },
  problemWith: () => null,
  ended: async () => {},
})
