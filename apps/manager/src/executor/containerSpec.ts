import type { Config } from '../config.ts'
import type { RunnerRow, RunRow } from '../db/schema.ts'
import { claudeConfigDir, volumeOf } from '../runners/volume.ts'
import type { ContainerSpec } from './docker.ts'

export const runLabel = 'sofa-lite.run'

export function containerSpecOf(run: RunRow, runner: RunnerRow, apiKey: string | null, config: Config): ContainerSpec {
  const env: Record<string, string> = {
    ...config.workerEnv,
    SOFA_RUN_ID: String(run.id),
    SOFA_REPO: run.repo,
    SOFA_BRANCH: run.branch,
    SOFA_PROMPT: run.prompt,
    SOFA_MODEL: run.model,
  }
  if (config.githubToken) env.GH_TOKEN = config.githubToken
  if (apiKey) env.ANTHROPIC_API_KEY = apiKey
  return {
    name: `sofa-lite-run-${run.id}`,
    image: config.workerImage,
    env,
    labels: { [runLabel]: String(run.id) },
    volume: runner.authKind === 'subscription' ? { name: volumeOf(runner.id), target: claudeConfigDir } : null,
  }
}
