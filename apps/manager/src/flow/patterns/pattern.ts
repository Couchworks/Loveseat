import type { Phase } from '@sofa-lite/shared'
import type { PhaseRunRow } from '../../db/schema.ts'
import type { ContributionOfRun } from '../../workItems/contributions.ts'
import type { WorkItemWithProject } from '../../workItems/store.ts'
import type { FlowContext } from '../context.ts'

/** `waiting` while Runs are under way; otherwise the Pattern is through, with the lead's Contribution if it ran. */
export type Progress = 'waiting' | { lead: ContributionOfRun | null }

export type PatternRunner = (
  context: FlowContext,
  found: WorkItemWithProject,
  phase: Phase,
  phaseRun: PhaseRunRow,
) => Progress
