import { phaseOfRun, reviewLoopCap } from '@loveseat/shared'
import type { PhaseRunRow, WorkItemRow } from '../db/schema.ts'
import { branchOf } from '../intake/brief.ts'
import { exactCopyProblem } from '../privateFiles/check.ts'
import { findWorkItem, setFlow, updateWorkItem, type WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'
import { failPhase } from './drive.ts'
import { findingsOfPhaseRun } from './findings.ts'
import { endPhaseRun, findPhaseRun, updatePhaseRun } from './phaseRuns.ts'
import { reload } from './reload.ts'
import { advance, startPhase } from './startPhase.ts'

/** A Review whose lead marked Findings `fix` sends the work back to Implement, until the loops run out. */
async function loopedBack(context: FlowContext, found: WorkItemWithProject, phaseRun: PhaseRunRow) {
  const fixes = findingsOfPhaseRun(context.db, phaseRun.id).filter((finding) => finding.decision === 'fix')
  if (fixes.length === 0 || found.item.reviewLoop >= reviewLoopCap) return false
  endPhaseRun(context.db, phaseRun.id, 'done')
  const loop = found.item.reviewLoop + 1
  updateWorkItem(context.db, found.item.id, { reviewLoop: loop })
  await startPhase(context, reload(context, found), 'implement', {
    loop,
    note: `Review loop ${loop}: fix ${fixes.map((finding) => `Finding ${finding.id}`).join(', ')}.`,
  })
  return true
}

/** Whether nothing moved the Work Item on while this completion awaited: Run again, a close, a failed Part. */
function stillCompleting(context: FlowContext, before: WorkItemRow, phaseRun: PhaseRunRow) {
  const current = findPhaseRun(context.db, phaseRun.id)
  const item = findWorkItem(context.db, before.id)?.item
  const unchanged = current?.status === 'running' && current.completedAt === phaseRun.completedAt
  return unchanged && item?.status === before.status && item.phase === before.phase
}

/**
 * Fails the Phase when the Project's private files are on its branches. When the check couldn't be done, Retry does
 * only it again; after a match, Retry runs the Phase afresh, on branches deleted from GitHub. The check can take
 * minutes and the flow isn't serialised, so a decision made meanwhile wins and its result is dropped.
 */
async function stoppedByPrivateFiles(context: FlowContext, found: WorkItemWithProject, phaseRun: PhaseRunRow) {
  const before = reload(context, found).item
  const parts = phaseRun.phase === 'implement' ? (phaseRun.parts ?? []).map((part) => part.branch) : []
  const problem = await exactCopyProblem(context, found, [branchOf(found.item.key), ...parts])
  if (!stillCompleting(context, before, phaseRun)) return true
  if (!problem) return false
  if (problem.retryable) updatePhaseRun(context.db, phaseRun.id, { completedAt: null })
  await failPhase(context, found, phaseRun, problem.message)
  return true
}

/** Its Pattern is through: the Phase waits at its Gate, loops back, or hands over to the next Phase. */
export async function completePhase(context: FlowContext, found: WorkItemWithProject, phaseRun: PhaseRunRow) {
  // Two Runs ending together may both drive the Phase Run through; only the first completes it.
  if (phaseRun.completedAt) return
  const completed = updatePhaseRun(context.db, phaseRun.id, { completedAt: new Date().toISOString() })
  const phase = phaseOfRun(phaseRun)

  const builds = phase.key === 'implement' || phase.key === 'integrate'
  if (builds && (await stoppedByPrivateFiles(context, found, completed))) return
  if (phase.key === 'review' && (await loopedBack(context, found, completed))) return

  if (phase.gate === 'approve') {
    updatePhaseRun(context.db, phaseRun.id, { status: 'waiting_gate' })
    setFlow(context.db, found.item.id, 'waiting_gate', {
      phase: phase.key,
      waitReason: `The ${phase.name} waits for approval: approve it, or send it back with a note.`,
    })
    await context.refresh(found.item.id)
    return
  }
  endPhaseRun(context.db, phaseRun.id, 'done')
  await advance(context, reload(context, found), phase.key)
}
