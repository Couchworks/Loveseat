import { blocked, phaseOf } from '@loveseat/shared'
import type { QuestionRow, RunRow } from '../db/schema.ts'
import { checkingReason } from '../intake/blockers.ts'
import { activeRunsOfWorkItem, findRunRow } from '../runs/store.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import { closeQuestionsOf } from '../workItems/questions.ts'
import { findWorkItem, setFlow, type WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'
import { drivePhase, failPhase } from './drive.ts'
import { endPhaseRun, findPhaseRun, latestPhaseRun, phaseRunsOf, updatePhaseRun } from './phaseRuns.ts'
import { reload } from './reload.ts'
import { startPhase } from './startPhase.ts'

const keptParts = 'Parts that are done or still running are kept.'

function partFailure(run: RunRow) {
  if (run.status === 'succeeded') {
    return `Part ${run.part}'s Builder finished blocked. Read its Contribution, then Retry. ${keptParts}`
  }
  const why = run.error ? `: ${run.error}` : '.'
  return `Run ${run.id} of Part ${run.part}'s Builder ${run.status}${why} Retry runs it again; ${keptParts}`
}

/** A Run of a Phase ended: a failed Run fails its Phase, and one that ended well moves its Pattern on. */
export async function runEnded(context: FlowContext, run: RunRow) {
  const found = run.workItemId ? findWorkItem(context.db, run.workItemId) : null
  const phaseRun = run.phaseRunId ? findPhaseRun(context.db, run.phaseRunId) : null
  if (!found) return
  if (!phaseRun || found.item.status === 'closed' || phaseRun.status !== 'running') {
    await context.refresh(found.item.id)
    return
  }
  const outcome = contributionOfRun(context.db, run.id)?.outcome
  if (run.part !== null && (run.status !== 'succeeded' || outcome === blocked)) {
    return failPhase(context, found, phaseRun, partFailure(run))
  }
  if (run.status !== 'succeeded') {
    const why = run.error ? `: ${run.error}` : '.'
    return failPhase(context, found, phaseRun, `Run ${run.id} of the ${run.role} ${run.status}${why}`)
  }
  // Failing here, before the Pattern completes, keeps the attempt open: Retry reruns only the lead, over the same
  // Contributions and Findings.
  if (run.step === 'lead' && outcome === blocked) {
    return failPhase(context, found, phaseRun, `The ${run.role} finished blocked. Read its Contribution, then Retry.`)
  }
  await drivePhase(context, found, phaseRun)
}

/** The asking Run's Phase pauses until a User answers. */
export function asked(context: FlowContext, found: WorkItemWithProject, phaseRunId: number, run: RunRow) {
  updatePhaseRun(context.db, phaseRunId, { status: 'waiting_question' })
  setFlow(context.db, found.item.id, 'waiting_question', {
    waitReason: `The ${run.role} asks a Question: answer it to go on with the ${phaseOf(found.item.phase).name}.`,
  })
}

/** The answer resumes the same Phase with a new Run, which reads the Question and its answer. */
export async function answered(context: FlowContext, found: WorkItemWithProject, question: QuestionRow) {
  if (found.item.status !== 'waiting_question') return
  const asking = question.runId ? findRunRow(context.db, question.runId) : null
  const phaseRun = asking?.phaseRunId ? findPhaseRun(context.db, asking.phaseRunId) : null
  if (phaseRun?.status !== 'waiting_question') return startPhase(context, found, found.item.phase, { force: true })
  const resumed = updatePhaseRun(context.db, phaseRun.id, { status: 'running' })
  setFlow(context.db, found.item.id, 'running')
  await drivePhase(context, reload(context, found), resumed)
}

const stoppedOnClose = ['running', 'waiting_question', 'waiting_validation']

/** A done Work Item stays done when its issue closes, as merging its pull request may close it. */
export async function closed(context: FlowContext, found: WorkItemWithProject) {
  const { item } = found
  if (item.status === 'done' || item.status === 'closed') return
  setFlow(context.db, item.id, 'closed', { waitReason: 'Its issue was closed.' })
  closeQuestionsOf(context.db, item.id)
  const phaseRun = latestPhaseRun(context.db, item.id, item.phase)
  if (phaseRun && stoppedOnClose.includes(phaseRun.status)) endPhaseRun(context.db, phaseRun.id, 'stopped')
  for (const run of activeRunsOfWorkItem(context.db, item.id)) await context.cancel(run.id)
  await context.refresh(item.id)
}

/** It resumes at its Phase, waiting at the Gate for a User to approve going on, or on its blockers if it never began. */
export async function reopened(context: FlowContext, found: WorkItemWithProject) {
  if (found.item.status !== 'closed') return
  if (phaseRunsOf(context.db, found.item.id).length === 0) {
    setFlow(context.db, found.item.id, 'waiting_blocker', { waitReason: checkingReason })
    return context.checkBlockers(found.item.id)
  }
  setFlow(context.db, found.item.id, 'waiting_gate', {
    waitReason: `Its issue was reopened: approve to go on with the ${phaseOf(found.item.phase).name}.`,
  })
  await context.refresh(found.item.id)
}
