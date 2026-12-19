import type { Vendor } from '@sofa-lite/shared'
import type { Config } from '../config.ts'
import type { RunnerRow, RunRow } from '../db/schema.ts'
import { homeOf } from '../runners/volume.ts'
import type { ContainerSpec } from './docker.ts'

export const runLabel = 'sofa-lite.run'

// Sofa kept an OpenAI key out of the container behind a forwarder; Lite hands it in, like Claude's.
const apiKeyVariable: Record<Vendor, string> = { claude: 'ANTHROPIC_API_KEY', codex: 'OPENAI_API_KEY' }

export function containerSpecOf(
  run: RunRow,
  runner: RunnerRow,
  apiKey: string | null,
  runEnv: Record<string, string>,
  config: Config,
): ContainerSpec {
  const env: Record<string, string> = {
    ...config.workerEnv,
    ...runEnv,
    SOFA_RUN_ID: String(run.id),
    SOFA_VENDOR: runner.vendor,
    SOFA_REPO: run.repo,
    SOFA_BRANCH: run.branch,
    SOFA_PROMPT: run.prompt,
    SOFA_MODEL: run.model,
  }
  if (apiKey) env[apiKeyVariable[runner.vendor]] = apiKey
  return {
    name: `sofa-lite-run-${run.id}`,
    image: config.workerImages[runner.vendor],
    env,
    labels: { [runLabel]: String(run.id) },
    volume: runner.volumeName ? { name: runner.volumeName, target: homeOf[runner.vendor] } : null,
    network: config.workerNetwork,
    // Docker Desktop knows host.docker.internal; Linux needs it mapped to the host's gateway.
    extraHosts: config.workerNetwork ? [] : ['host.docker.internal:host-gateway'],
  }
}
