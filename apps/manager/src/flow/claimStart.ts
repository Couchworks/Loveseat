import type { PhaseKey } from '@loveseat/shared'
import type { Db } from '../db/index.ts'
import { findWorkItem, setFlow } from '../workItems/store.ts'
import { phaseRunsOf } from './phaseRuns.ts'

/**
 * Starting a Phase may wait on GitHub before its attempt exists. Marking the Work Item running first refuses a second
 * decision meanwhile. Returns null when its issue is closed, or else what tells, after the wait, whether the start still
 * stands: not when the issue closed or another attempt began.
 */
export function claimStart(db: Db, workItemId: number, phase: PhaseKey) {
  const lastAttempt = () => phaseRunsOf(db, workItemId).at(-1)?.id
  const before = lastAttempt()
  if (findWorkItem(db, workItemId)?.item.status === 'closed') return null
  setFlow(db, workItemId, 'running', { phase })
  return () => {
    const item = findWorkItem(db, workItemId)?.item
    return item?.status === 'running' && item.phase === phase && lastAttempt() === before
  }
}
