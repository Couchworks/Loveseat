import { skippedForSkill, type Phase, type PhaseKey } from '@loveseat/shared'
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

/** Showcase needs somewhere to keep screenshots, and a Preview to take them of unless the repository makes captures. */
function showcaseSkip(context: FlowContext, { item, project }: WorkItemWithProject) {
  const { artifacts } = context.config
  if (!artifacts) {
    return 'Loveseat has no artifacts Worker (ARTIFACTS_URL and ARTIFACTS_SIGNING_SECRET), so it can keep no screenshots.'
  }
  if (project.previews === 'captures') return null
  if (project.previews === 'none') return `Project ${project.key} has no Preview.`
  if (project.previews === 'build' && !artifacts.previewHostSuffix && item.previewSource !== 'ci') {
    return "Loveseat takes no uploaded Preview (no PREVIEW_HOST_SUFFIX), and the Project's CI deployed none."
  }
  return null
}

const withoutPullRequest: Partial<Record<PhaseKey, string>> = {
  review: 'There is no pull request to review.',
  integrate: 'There is no pull request to integrate.',
  showcase: 'There is no pull request to show.',
}

/** A skill Work Item has no Triage, Spec or Plan, and a skill that changed nothing has nothing to review or show. */
function skillSkip({ item }: WorkItemWithProject, key: PhaseKey) {
  if (item.kind !== 'skill') return null
  if (skippedForSkill.includes(key)) return 'A skill Work Item runs its skill instead.'
  return item.prNumber ? null : (withoutPullRequest[key] ?? null)
}

/** Why the Phase is skipped for this Work Item, or null when it runs. `force` runs it all the same, if it can run. */
export async function skipReason(context: FlowContext, found: WorkItemWithProject, phase: Phase, force: boolean) {
  const cannot = skillSkip(found, phase.key) ?? (phase.key === 'showcase' ? showcaseSkip(context, found) : null)
  if (cannot) return cannot
  if (force) return null
  if (phase.skippedOnSmallTrack && found.item.track === 'small') return 'Skipped on the small Track.'
  if (phase.key === 'integrate') return integrateSkip(context, found)
  return null
}
