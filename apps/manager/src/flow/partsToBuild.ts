import { numberedParts, splitParts } from '@loveseat/shared'
import type { Db } from '../db/index.ts'
import { settledContributionsOf } from '../workItems/contributions.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { phaseRunsOf } from './phaseRuns.ts'

/**
 * The Parts a new Implement attempt builds: those of the latest Plan a User approved, while the Work Item has no pull
 * request yet, on branches named after that Plan. Review loops and send-backs from Validate always have one, so they run a single Builder.
 */
export function partsToBuild(db: Db, { item }: WorkItemWithProject) {
  if (item.prNumber) return null
  const approved = phaseRunsOf(db, item.id)
    .filter((phaseRun) => phaseRun.phase === 'plan' && phaseRun.status === 'done' && phaseRun.decidedBy !== null)
    .at(-1)
  if (!approved) return null
  const plan = settledContributionsOf(db, approved.id, 'lead')
    .filter(({ contribution }) => contribution.outcome === 'planned')
    .at(-1)
  const parts = plan ? numberedParts(plan.contribution.fields) : null
  return parts ? splitParts(item.key, approved.id, parts) : null
}
