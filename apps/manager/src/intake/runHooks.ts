import { adHocHooks, type RunHooks } from '../executor/hooks.ts'
import { updateRun } from '../runs/store.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import { questionOfRun } from '../workItems/questions.ts'
import { findWorkItem, setState } from '../workItems/store.ts'
import type { IntakeContext } from './context.ts'
import type { Refresh } from './report.ts'
import { hashRunToken, newRunToken } from './runToken.ts'
import { hasActiveRun } from './startRun.ts'
import { findRunRow } from '../runs/store.ts'

export const endedWithoutFinish = 'The Run ended without calling finish or ask.'

export function intakeRunHooks(context: IntakeContext, refresh: Refresh): RunHooks {
  const { db, config } = context
  const adHoc = adHocHooks(config)

  return {
    async prepare(run) {
      const found = run.workItemId ? findWorkItem(db, run.workItemId) : null
      if (!found) return adHoc.prepare(run)

      const runToken = newRunToken()
      updateRun(db, run.id, { mcpTokenHash: hashRunToken(runToken) })
      const env: Record<string, string> = {
        SOFA_WORK_ITEM: found.item.key,
        SOFA_MCP_URL: config.workerMcpUrl,
        SOFA_RUN_TOKEN: runToken,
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
      const workItemId = findRunRow(db, runId)?.workItemId
      const found = workItemId ? findWorkItem(db, workItemId) : null
      if (!found) return
      if (found.item.state === 'running' && !hasActiveRun(context, found.item.id)) setState(db, found.item.id, 'open')
      await refresh(found.item.id)
    },
  }
}
