import { phaseOf } from '@loveseat/shared'
import type { PhaseRunRow, RunRow } from '../db/schema.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'
import { failPhase } from './drive.ts'
import { findPhaseRun } from './phaseRuns.ts'
import { beginPhase } from './startPhase.ts'

/** Cancels the Runs an open attempt replaces, then begins it. A Run that can't be cancelled fails it, for a User to Retry. */
export async function replaceRuns(
  context: FlowContext,
  found: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  replaced: RunRow[],
) {
  const uncancelled: string[] = []
  for (const run of replaced) {
    try {
      await context.cancel(run.id)
    } catch (error) {
      console.error(`Could not cancel Run ${run.id}:`, error)
      uncancelled.push(`Run ${run.id} (${(error as Error).message})`)
    }
  }
  if (uncancelled.length === 0) return beginPhase(context, found, phaseRun)
  if (findPhaseRun(context.db, phaseRun.id)?.status !== 'running') return
  const reason = `The ${phaseOf(phaseRun.phase).name} didn't start, because Loveseat couldn't cancel ${uncancelled.join(', ')}. Retry starts it.`
  await failPhase(context, found, phaseRun, reason)
}
