import { adHocHooks, type RunHooks } from '../executor/hooks.ts'
import type { Config } from '../config.ts'
import type { FlowContext } from '../flow/context.ts'
import { findPhaseRun } from '../flow/phaseRuns.ts'
import { runEnded } from '../flow/lifecycle.ts'
import { findRunRow, updateRun } from '../runs/store.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import { questionOfRun } from '../workItems/questions.ts'
import { findWorkItem } from '../workItems/store.ts'
import { hashRunToken, newRunToken } from './runToken.ts'

export const endedWithoutFinish = 'The Run ended without calling finish or ask.'

// Chromium resolves every *.localhost name to its own loopback, so in a container a local Preview needs mapping to the host.
const browserEnv = (config: Config): Record<string, string> => ({
  LOVESEAT_BROWSER: '1',
  ...(config.artifacts?.previewHostSuffix === '.localhost' && {
    LOVESEAT_BROWSER_HOST_RULES: 'MAP *.localhost host.docker.internal',
  }),
})

export function intakeRunHooks(context: FlowContext): RunHooks {
  const { db, config } = context
  const adHoc = adHocHooks(config)

  return {
    async prepare(run) {
      const found = run.workItemId ? findWorkItem(db, run.workItemId) : null
      if (!found) return adHoc.prepare(run)

      const runToken = newRunToken()
      updateRun(db, run.id, { mcpTokenHash: hashRunToken(runToken) })
      const env: Record<string, string> = {
        LOVESEAT_WORK_ITEM: found.item.key,
        LOVESEAT_MCP_URL: config.workerMcpUrl,
        LOVESEAT_RUN_TOKEN: runToken,
        ...(run.phaseRunId && findPhaseRun(db, run.phaseRunId)?.phase === 'showcase' && browserEnv(config)),
      }
      if (context.github) {
        env.GH_TOKEN = await context.github.repoToken(found.project.installationId, found.project.repo)
      }
      return { env, secrets: [runToken, env.GH_TOKEN ?? null].filter((secret) => secret !== null) }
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
