import type { PhaseKey } from './flow/types.ts'
import type { Project } from './project.ts'

/** Where a Phase's Runner comes from: a pin for the Phase, the Project's own Runner, or the site default. */
export type RunnerSource = 'pinned' | 'project' | 'site'
export type RunnerChoice = { runnerId: number; source: RunnerSource }

type RunnerChoices = Pick<Project, 'defaultRunnerId' | 'phaseRunners'>

/** A null `defaultRunnerId` means the Project follows the site default. */
export function runnerChoiceOf(
  project: RunnerChoices,
  phase: PhaseKey,
  siteDefaultRunnerId: number | null,
): RunnerChoice | null {
  const pinned = (project.phaseRunners as Partial<Record<PhaseKey, number>>)[phase]
  if (pinned) return { runnerId: pinned, source: 'pinned' }
  if (project.defaultRunnerId) return { runnerId: project.defaultRunnerId, source: 'project' }
  if (siteDefaultRunnerId) return { runnerId: siteDefaultRunnerId, source: 'site' }
  return null
}

/** The Runners some Project runs on, by its own default, a pin, or by following the site default. */
export function runnerIdsInUse(projects: RunnerChoices[], siteDefaultRunnerId: number | null): Set<number> {
  const used = new Set(
    projects.flatMap((project) => [
      ...(project.defaultRunnerId ? [project.defaultRunnerId] : []),
      ...Object.values(project.phaseRunners),
    ]),
  )
  if (siteDefaultRunnerId && projects.some((project) => project.defaultRunnerId === null)) used.add(siteDefaultRunnerId)
  return used
}
