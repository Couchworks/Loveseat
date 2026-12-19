import { blocked, type Agent, type Step } from '@sofa-lite/shared'
import type { PhaseRunRow } from '../../db/schema.ts'
import { isActive } from '../../runs/status.ts'
import { runsOfPhaseRun } from '../../runs/store.ts'
import { settledContributionsOf, type ContributionOfRun } from '../../workItems/contributions.ts'
import type { WorkItemWithProject } from '../../workItems/store.ts'
import type { FlowContext } from '../context.ts'
import { queueRun } from '../queueRun.ts'

/**
 * Queues a Run for each Agent of the step that has neither a Contribution from a Run that succeeded (and, for the
 * lead, didn't finish blocked) nor a Run under way. Returns the step's Contributions once every Agent has one, or null while some are missing.
 */
export function driveStep(
  context: FlowContext,
  found: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  agents: Agent[],
  step: Step,
): ContributionOfRun[] | null {
  // A lead that finished blocked failed its Phase; on Retry, it runs again over the same step's work.
  const settled = settledContributionsOf(context.db, phaseRun.id, step).filter(
    ({ contribution }) => step !== 'lead' || contribution.outcome !== blocked,
  )
  const underWay = runsOfPhaseRun(context.db, phaseRun.id).filter((run) => run.step === step && isActive(run.status))
  const missing = agents.filter((agent) => !settled.some(({ run }) => run.role === agent.name))
  for (const agent of missing) {
    if (!underWay.some((run) => run.role === agent.name)) queueRun(context, found, phaseRun, agent, step)
  }
  return missing.length === 0 ? settled : null
}
