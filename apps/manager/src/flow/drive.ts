import { phaseOf } from '@sofa-lite/shared'
import type { PhaseRunRow } from '../db/schema.ts'
import { setFlow, type WorkItemWithProject } from '../workItems/store.ts'
import { completePhase } from './complete.ts'
import { FlowRefused, type FlowContext } from './context.ts'
import { patternRunners } from './patterns/index.ts'
import { findPhaseRun, updatePhaseRun } from './phaseRuns.ts'

/** Fails the Phase Run: it waits for a User to Retry it. */
export async function failPhase(
  context: FlowContext,
  found: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  reason: string,
) {
  updatePhaseRun(context.db, phaseRun.id, { status: 'failed' })
  setFlow(context.db, found.item.id, 'failed', { phase: phaseRun.phase, waitReason: reason })
  await context.refresh(found.item.id)
}

/** Moves a running Phase Run's Pattern on: queues the Runs it needs next, or completes the Phase. */
export async function drivePhase(context: FlowContext, found: WorkItemWithProject, phaseRun: PhaseRunRow) {
  const current = findPhaseRun(context.db, phaseRun.id)!
  if (current.status !== 'running') return
  const phase = phaseOf(current.phase)
  if (phase.pattern === 'human') return
  let progress
  try {
    progress = patternRunners[phase.pattern](context, found, phase, current)
  } catch (error) {
    if (!(error instanceof FlowRefused)) throw error
    return failPhase(context, found, current, error.message)
  }
  if (progress === 'waiting') {
    await context.refresh(found.item.id)
    return
  }
  await completePhase(context, found, findPhaseRun(context.db, current.id)!, progress.lead)
}
