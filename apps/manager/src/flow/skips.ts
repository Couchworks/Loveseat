import type { Phase } from '@sofa-lite/shared'
import { tryGitHub } from '../intake/context.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'

async function integrateSkip(context: FlowContext, { item, project }: WorkItemWithProject) {
  if (!item.prNumber) return 'There is no pull request to integrate.'
  const ref = { installationId: project.installationId, repo: project.repo }
  const facts = await tryGitHub(context, `read ${project.repo}#${item.prNumber}`, (github) =>
    github.pullRequest(ref, item.prNumber!),
  )
  // When GitHub can't say, the Integrator looks for itself.
  return facts?.mergeableState === 'clean' ? 'The pull request merges cleanly into the main branch.' : null
}

/** Why the Phase is skipped for this Work Item, or null when it runs. `force` runs it all the same, unless it is not built yet. */
export async function skipReason(context: FlowContext, found: WorkItemWithProject, phase: Phase, force: boolean) {
  if (phase.placeholder) return phase.placeholder
  if (force) return null
  if (phase.skippedOnSmallTrack && found.item.track === 'small') return 'Skipped on the small Track.'
  if (phase.key === 'integrate') return integrateSkip(context, found)
  return null
}
