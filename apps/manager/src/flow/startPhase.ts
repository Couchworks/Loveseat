import { phaseAfter, phaseOf, phaseOfRun, type PhaseKey } from '@loveseat/shared'
import { setFlow, type WorkItemWithProject } from '../workItems/store.ts'
import { claimStart } from './claimStart.ts'
import type { FlowContext } from './context.ts'
import { drivePhase } from './drive.ts'
import { partsToBuild } from './partsToBuild.ts'
import { personaFor } from './personaFor.ts'
import { createPhaseRun, updatePhaseRun } from './phaseRuns.ts'
import { reload } from './reload.ts'
import { skipReason } from './skips.ts'

export type PhaseStart = { note?: string | null; noteBy?: string | null; loop?: number; force?: boolean }

/** Starts a new attempt at the Phase, or records it skipped and goes on to the next. */
export async function startPhase(
  context: FlowContext,
  found: WorkItemWithProject,
  key: PhaseKey,
  { note = null, noteBy = null, loop = found.item.reviewLoop, force = false }: PhaseStart = {},
): Promise<void> {
  const { db } = context
  const stillStands = claimStart(db, found.item.id, key)
  if (!stillStands) return
  const phase = phaseOf(key)
  const skipped = await skipReason(context, found, phase, force)
  if (!stillStands()) return
  if (skipped) {
    const now = new Date().toISOString()
    createPhaseRun(db, {
      workItemId: found.item.id,
      phase: key,
      status: 'skipped',
      skippedReason: skipped,
      endedAt: now,
    })
    return advance(context, reload(context, found), key)
  }

  const chosen = await personaFor(context, reload(context, found), key)
  if (!stillStands()) return
  const current = reload(context, found)
  const parts = key === 'implement' ? partsToBuild(db, current) : null
  const { pattern } = phaseOfRun({ phase: key, parts })
  const step = pattern === 'panel' || pattern === 'review' || pattern === 'parts' ? 'panel' : 'lead'
  const phaseRun = createPhaseRun(db, {
    workItemId: found.item.id,
    phase: key,
    step,
    loop,
    note,
    noteBy,
    parts,
    ...chosen,
  })
  if (pattern === 'human') {
    updatePhaseRun(db, phaseRun.id, { status: 'waiting_validation' })
    setFlow(db, found.item.id, 'waiting_validation', {
      phase: key,
      waitReason: 'Validate the work: Accept merges the pull request, or send it back to Implement with a note.',
    })
    await context.refresh(found.item.id)
    return
  }
  await drivePhase(context, current, phaseRun)
}

/** Starts the Phase after `key`, or ends the Work Item done after the last. */
export async function advance(context: FlowContext, found: WorkItemWithProject, key: PhaseKey) {
  const next = phaseAfter(key)
  if (next) return startPhase(context, found, next.key)
  setFlow(context.db, found.item.id, 'done')
  await context.refresh(found.item.id)
}
