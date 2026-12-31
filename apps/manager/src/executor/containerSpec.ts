import type { Vendor } from '@loveseat/shared'
import type { Config } from '../config.ts'
import type { RunnerRow, RunRow } from '../db/schema.ts'
import { homeOf } from '../runners/volume.ts'
import type { ContainerSpec } from './docker.ts'
import type { PreparedRun } from './hooks.ts'

export const runLabel = 'loveseat.run'

/**
 * An API key Runner's container gets the forwarder's address and its Run's forwarder token, never the key: Claude
 * Code reads them as its base URL and API key, Codex through the custom provider its run script configures.
 */
function forwardEnv(vendor: Vendor, token: string, config: Config): Record<string, string> {
  const origin = new URL(config.workerMcpUrl).origin
  return vendor === 'claude'
    ? { ANTHROPIC_BASE_URL: `${origin}/forward/anthropic`, ANTHROPIC_API_KEY: token }
    : { LOVESEAT_OPENAI_BASE_URL: `${origin}/forward/openai/v1`, LOVESEAT_FORWARD_TOKEN: token }
}

export function containerSpecOf(
  run: RunRow,
  runner: RunnerRow,
  image: string,
  forwardToken: string | null,
  prepared: Pick<PreparedRun, 'env' | 'mounts'>,
  config: Config,
): ContainerSpec {
  const env: Record<string, string> = {
    ...config.workerEnv,
    ...prepared.env,
    LOVESEAT_RUN_ID: String(run.id),
    LOVESEAT_VENDOR: runner.vendor,
    LOVESEAT_REPO: run.repo,
    LOVESEAT_BRANCH: run.branch,
    LOVESEAT_PROMPT: run.prompt,
    LOVESEAT_MODEL: run.model,
    ...(run.effort && { LOVESEAT_EFFORT: run.effort }),
  }
  if (forwardToken) Object.assign(env, forwardEnv(runner.vendor, forwardToken, config))
  return {
    name: `loveseat-run-${run.id}`,
    image,
    env,
    labels: { [runLabel]: String(run.id) },
    volumes: [
      ...(runner.volumeName ? [{ name: runner.volumeName, target: homeOf[runner.vendor], readOnly: false }] : []),
      ...prepared.mounts,
    ],
    network: config.workerNetwork,
    memory: config.workerMemory,
    // Docker Desktop knows host.docker.internal; Linux needs it mapped to the host's gateway.
    extraHosts: config.workerNetwork ? [] : ['host.docker.internal:host-gateway'],
  }
}
