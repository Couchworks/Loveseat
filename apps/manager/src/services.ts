import { httpArtifactsClient, type ArtifactsClient } from './artifacts/client.ts'
import type { Config } from './config.ts'
import type { Db } from './db/index.ts'
import type { DockerClient } from './executor/docker.ts'
import { createExecutor } from './executor/executor.ts'
import type { GitHubClient } from './github/client.ts'
import { createIntake } from './intake/intake.ts'
import { createForwards } from './forward/forwards.ts'
import { createFileListings } from './privateFiles/listings.ts'
import { createSignInChecks } from './runners/signIn.ts'
import { createLive } from './runs/live.ts'

export function createServices(
  config: Config,
  db: Db,
  docker: DockerClient,
  github: GitHubClient | null,
  artifacts: ArtifactsClient | null = config.artifacts && httpArtifactsClient(config.artifacts),
) {
  const live = createLive()
  // The intake and the executor need each other: Runs end through the intake's hooks, and the intake queues
  // and cancels Runs.
  let kick = () => {}
  let cancel = async (_runId: number) => {}
  const listings = createFileListings({ db, docker, config })
  const intake = createIntake({
    db,
    config,
    github,
    docker,
    listings,
    artifacts,
    kick: () => kick(),
    cancel: (runId) => cancel(runId),
  })
  const forwards = createForwards()
  const signIns = createSignInChecks({ db, docker, config })
  const executor = createExecutor({ db, docker, live, config, hooks: intake.hooks, forwards, signIns })
  kick = executor.kick
  cancel = executor.cancel

  // Waits until no Run and no GitHub write is in flight; tests use it to settle.
  async function idle() {
    do {
      await executor.idle()
      await intake.idle()
    } while (executor.busy() || intake.busy())
  }

  return { executor, live, intake, github, docker, listings, forwards, signIns, artifacts, idle }
}

export type Services = ReturnType<typeof createServices>
