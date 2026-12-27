import { phaseOf } from '@loveseat/shared'
import { eq } from 'drizzle-orm'
import { workItems } from '../db/schema.ts'
import { setFlow } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'
import { latestPhaseRun } from './phaseRuns.ts'

/** A Phase the manager stopped in the middle of starting has no attempt that would ever move on, so a User retries it. */
export function recoverStarts(context: FlowContext) {
  const running = context.db.select().from(workItems).where(eq(workItems.status, 'running')).all()
  for (const item of running) {
    if (latestPhaseRun(context.db, item.id, item.phase)?.status === 'running') continue
    setFlow(context.db, item.id, 'failed', {
      waitReason: `Loveseat restarted while the ${phaseOf(item.phase).name} was starting. Retry starts it again.`,
    })
    void context.refresh(item.id)
  }
}
