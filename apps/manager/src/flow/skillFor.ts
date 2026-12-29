import type { PhaseKey } from '@loveseat/shared'
import { resolveSkill, type Resolved } from '../skills/resolveSkill.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'

/** The skill a new attempt at the Phase runs: only a skill Work Item's Implement runs one, and asks GitHub for it. */
export async function skillFor(
  context: FlowContext,
  { item, project }: WorkItemWithProject,
  phase: PhaseKey,
): Promise<Resolved | { skill: null }> {
  if (phase !== 'implement' || item.kind !== 'skill') return { skill: null }
  return resolveSkill(context.github, project, item)
}
