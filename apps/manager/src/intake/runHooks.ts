import { filesTarget } from '@loveseat/shared'
import { adHocHooks, type RunHooks } from '../executor/hooks.ts'
import { projectDockerfilePath } from '../executor/projectDockerfile.ts'
import type { Config } from '../config.ts'
import type { FlowContext } from '../flow/context.ts'
import { findPhaseRun } from '../flow/phaseRuns.ts'
import { runEnded } from '../flow/lifecycle.ts'
import { filesMountsOf } from '../privateFiles/volume.ts'
import { findRunRow, updateRun } from '../runs/store.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import { questionOfRun } from '../workItems/questions.ts'
import { findWorkItem } from '../workItems/store.ts'
import { branchOf, browserShowcase } from './brief.ts'
import { hashRunToken, newRunToken } from './runToken.ts'

export const endedWithoutFinish = 'The Run ended without calling finish or ask.'

// Chromium resolves every *.localhost name to its own loopback, so in a container a local Preview needs mapping to the host.
const browserEnv = (config: Config): Record<string, string> => ({
  LOVESEAT_BROWSER: '1',
  ...(config.artifacts?.previewHostSuffix === '.localhost' && {
    LOVESEAT_BROWSER_HOST_RULES: 'MAP *.localhost host.docker.internal',
  }),
})

// The worker's browser sends these only to preview hosts; Access gives service tokens no cookie to pass instead.
const previewAccessOf = (config: Config) => {
  const artifacts = config.artifacts
  if (!artifacts?.previewAccess || !artifacts.previewHostSuffix) return null
  return { hostSuffix: artifacts.previewHostSuffix, ...artifacts.previewAccess }
}

export function intakeRunHooks(context: FlowContext): RunHooks {
  const { db, config } = context
  const adHoc = adHocHooks(config)

  return {
    async projectDockerfile(run) {
      const found = run.workItemId ? findWorkItem(db, run.workItemId) : null
      if (!found || !context.github) return null
      const { installationId, repo, key } = found.project
      try {
        const text = await context.github.defaultBranchFile({ installationId, repo }, projectDockerfilePath)
        return text === null ? null : { projectKey: key, text }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        throw new Error(`Couldn't read ${projectDockerfilePath} from ${repo}'s default branch: ${message}`, {
          cause: error,
        })
      }
    },

    async prepare(run) {
      const found = run.workItemId ? findWorkItem(db, run.workItemId) : null
      if (!found) return adHoc.prepare(run)

      const mounts = await filesMountsOf(context.docker, found.project)
      const runToken = newRunToken()
      updateRun(db, run.id, { mcpTokenHash: hashRunToken(runToken) })
      const phase = run.phaseRunId !== null ? findPhaseRun(db, run.phaseRunId)?.phase : undefined
      const browser = phase !== undefined && browserShowcase(phase, found.project)
      const previewAccess = browser ? previewAccessOf(config) : null
      const env: Record<string, string> = {
        LOVESEAT_WORK_ITEM: found.item.key,
        LOVESEAT_MCP_URL: config.workerMcpUrl,
        LOVESEAT_RUN_TOKEN: runToken,
        ...(browser && browserEnv(config)),
        ...(previewAccess && { LOVESEAT_PREVIEW_ACCESS: JSON.stringify(previewAccess) }),
        // A new Part branch starts from the Work Item's branch when that is pushed, rather than from the main branch.
        ...(run.part !== null && { LOVESEAT_BASE_BRANCH: branchOf(found.item.key) }),
        ...(mounts.length > 0 && { LOVESEAT_FILES: filesTarget }),
      }
      if (context.github) {
        env.GH_TOKEN = await context.github.repoToken(found.project.installationId, found.project.repo)
      }
      const secrets = [runToken, env.GH_TOKEN ?? null, previewAccess?.clientSecret ?? null]
      return { env, secrets: secrets.filter((secret) => secret !== null), mounts }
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
