import { previewAccessState } from '../artifacts/previewAccess.ts'
import { previewUrlOf } from '../artifacts/uploads.ts'
import { adHocHooks, type RunHooks } from '../executor/hooks.ts'
import type { Config } from '../config.ts'
import type { FlowContext } from '../flow/context.ts'
import { findPhaseRun } from '../flow/phaseRuns.ts'
import { runEnded } from '../flow/lifecycle.ts'
import { findRunRow, updateRun } from '../runs/store.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import { questionOfRun } from '../workItems/questions.ts'
import { findWorkItem, type WorkItemWithProject } from '../workItems/store.ts'
import { branchOf } from './brief.ts'
import { hashRunToken, newRunToken } from './runToken.ts'

export const endedWithoutFinish = 'The Run ended without calling finish or ask.'

// Chromium resolves every *.localhost name to its own loopback, so in a container a local Preview needs mapping to the host.
const browserEnv = (config: Config): Record<string, string> => ({
  LOVESEAT_BROWSER: '1',
  ...(config.artifacts?.previewHostSuffix === '.localhost' && {
    LOVESEAT_BROWSER_HOST_RULES: 'MAP *.localhost host.docker.internal',
  }),
})

// A Showcase without the cookie still runs: a CI Preview needs none, and an uploaded one fails visibly.
async function previewAccessStateOf(config: Config, { item, project }: WorkItemWithProject) {
  const artifacts = config.artifacts
  if (!artifacts?.previewAccess || !artifacts.previewHostSuffix) return null
  const url = previewUrlOf(artifacts, artifacts.previewHostSuffix, project.key, branchOf(item.key))
  try {
    const state = await previewAccessState(artifacts.previewAccess, url)
    if (state) return state
    console.warn(`Cloudflare Access gave no cookie for ${url}; check the service token and its Service Auth policy.`)
  } catch (error) {
    console.warn(`Couldn't reach ${url} for its Access cookie:`, error)
  }
  return null
}

export function intakeRunHooks(context: FlowContext): RunHooks {
  const { db, config } = context
  const adHoc = adHocHooks(config)

  return {
    async prepare(run) {
      const found = run.workItemId ? findWorkItem(db, run.workItemId) : null
      if (!found) return adHoc.prepare(run)

      const runToken = newRunToken()
      updateRun(db, run.id, { mcpTokenHash: hashRunToken(runToken) })
      const showcase = run.phaseRunId !== null && findPhaseRun(db, run.phaseRunId)?.phase === 'showcase'
      const accessState = showcase ? await previewAccessStateOf(config, found) : null
      const env: Record<string, string> = {
        LOVESEAT_WORK_ITEM: found.item.key,
        LOVESEAT_MCP_URL: config.workerMcpUrl,
        LOVESEAT_RUN_TOKEN: runToken,
        ...(showcase && browserEnv(config)),
        ...(accessState && { LOVESEAT_BROWSER_STORAGE_STATE: JSON.stringify(accessState) }),
      }
      if (context.github) {
        env.GH_TOKEN = await context.github.repoToken(found.project.installationId, found.project.repo)
      }
      const secrets = [runToken, env.GH_TOKEN ?? null, accessState?.cookies[0]?.value ?? null]
      return { env, secrets: secrets.filter((secret) => secret !== null) }
    },

    problemWith(run) {
      if (!run.workItemId) return null
      return contributionOfRun(db, run.id) || questionOfRun(db, run.id) ? null : endedWithoutFinish
    },

    async ended(runId) {
      const run = findRunRow(db, runId)
      if (run) await runEnded(context, run)
    },
  }
}
