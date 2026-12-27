import { phaseOf } from '@loveseat/shared'
import { and, eq, isNotNull } from 'drizzle-orm'
import { phaseRuns } from '../db/schema.ts'
import { findWorkItem } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'
import { failPhase } from './drive.ts'

/** An attempt the manager stopped in the middle of starting has no Run that would move it on, so a User retries it. */
export function recoverStarts(context: FlowContext) {
  const cutOff = context.db
    .select()
    .from(phaseRuns)
    .where(and(eq(phaseRuns.status, 'running'), isNotNull(phaseRuns.starting)))
    .all()
  for (const phaseRun of cutOff) {
    const reason = `Loveseat restarted while the ${phaseOf(phaseRun.phase).name} was starting. Retry starts it again.`
    void failPhase(context, findWorkItem(context.db, phaseRun.workItemId)!, phaseRun, reason)
  }
}
