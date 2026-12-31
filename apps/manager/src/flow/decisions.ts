import { sendsBackToImplement, skippedForSkill, type PhaseKey } from '@loveseat/shared'
import type { GitHubClient } from '../github/client.ts'
import { branchOf } from '../intake/brief.ts'
import { exactCopyProblem } from '../privateFiles/check.ts'
import { activeRunsOfWorkItem } from '../runs/store.ts'
import { closeQuestionsOf } from '../workItems/questions.ts'
import { setFlow, updateWorkItem, type WorkItemWithProject } from '../workItems/store.ts'
import { greenHead } from './ciGate.ts'
import { FlowRefused, type FlowContext } from './context.ts'
import { drivePhase } from './drive.ts'
import { endPhaseRun, latestPhaseRun, updatePhaseRun } from './phaseRuns.ts'
import { reload } from './reload.ts'
import { replaceRuns } from './replaceRuns.ts'
import { advance, beginPhase, openPhase, startPhase } from './startPhase.ts'

const activeStatuses = ['running', 'waiting_question', 'waiting_gate', 'waiting_validation', 'failed']

function refuseUnless(found: WorkItemWithProject, status: WorkItemWithProject['item']['status'], what: string) {
  if (found.item.status !== status) throw new FlowRefused(`${found.item.key} doesn't wait for ${what}.`)
}

const currentPhaseRun = (context: FlowContext, found: WorkItemWithProject) =>
  latestPhaseRun(context.db, found.item.id, found.item.phase)

/** Approves the Phase at its Gate. A Work Item reopened mid-Phase has nothing to approve yet, so its Phase starts again: as it was asked to, if the close cut its start off. */
export async function approve(context: FlowContext, found: WorkItemWithProject, by: string) {
  refuseUnless(found, 'waiting_gate', 'an approval')
  const phaseRun = currentPhaseRun(context, found)
  if (phaseRun?.status === 'waiting_gate') {
    endPhaseRun(context.db, phaseRun.id, 'done', by)
    return advance(context, reload(context, found), phaseRun.phase)
  }
  const { note, noteBy, loop, starting } = phaseRun?.starting ? phaseRun : { starting: 'forced' }
  return startPhase(context, found, found.item.phase, { note, noteBy, loop, force: starting === 'forced' })
}

/**
 * Sends the Phase at its Gate back to run again with the note. From Validate, or from a failed Phase past Implement
 * such as Showcase, it goes back to Implement.
 */
export async function sendBack(context: FlowContext, found: WorkItemWithProject, note: string, by: string) {
  const { status, phase } = found.item
  const toImplement = status === 'waiting_validation' || (status === 'failed' && sendsBackToImplement(phase))
  if (!toImplement) refuseUnless(found, 'waiting_gate', 'a decision')
  const phaseRun = currentPhaseRun(context, found)
  if (phaseRun) endPhaseRun(context.db, phaseRun.id, 'sent_back', by)
  if (toImplement) {
    updateWorkItem(context.db, found.item.id, { reviewLoop: 0 })
    // A failed Phase may still have Runs of its panel going. Cancelling them waits, so the new attempt comes first: it
    // refuses a second send-back and keeps the note.
    const replaced = activeRunsOfWorkItem(context.db, found.item.id)
    const attempt = openPhase(context, found, 'implement', { note, noteBy: by, loop: 0 })
    return replaceRuns(context, found, attempt, replaced)
  }
  return startPhase(context, found, found.item.phase, { note, noteBy: by, loop: phaseRun?.loop, force: true })
}

function endDone(context: FlowContext, found: WorkItemWithProject, by: string) {
  const phaseRun = currentPhaseRun(context, found)
  if (phaseRun) endPhaseRun(context.db, phaseRun.id, 'done', by)
  setFlow(context.db, found.item.id, 'done')
  // The Report's GitHub edit mustn't hold up the answer; idle() still waits for it.
  void context.refresh(found.item.id)
}

/** The Work Items an Accept is checking or merging, by database, so a second Accept can't merge as well. */
const accepting = new WeakMap<FlowContext['db'], Set<number>>()

/**
 * Squash-merges the pull request and ends the Work Item done, unless its branch holds the Project's private files.
 * A skill that changed nothing has none to merge.
 */
export async function accept(context: FlowContext, found: WorkItemWithProject, by: string) {
  refuseUnless(found, 'waiting_validation', 'validation')
  const { item } = found
  if (!item.prNumber && item.kind === 'skill') return endDone(context, found, by)
  if (!item.prNumber) throw new FlowRefused(`${item.key} has no pull request to merge. Send it back to Implement.`)
  const { github } = context
  if (!github) throw new FlowRefused('Loveseat has no GitHub App, so it cannot merge the pull request.')
  if (!accepting.has(context.db)) accepting.set(context.db, new Set())
  const underWay = accepting.get(context.db)!
  if (underWay.has(item.id)) throw new FlowRefused(`${item.key} is being accepted already.`)
  underWay.add(item.id)
  try {
    await checkAndMerge(context, github, found, item.prNumber, by)
  } finally {
    underWay.delete(item.id)
  }
}

async function checkAndMerge(
  context: FlowContext,
  github: GitHubClient,
  found: WorkItemWithProject,
  prNumber: number,
  by: string,
) {
  const { item, project } = found
  const ref = { installationId: project.installationId, repo: project.repo }
  const headSha = await greenHead(github, ref, prNumber)
  const leaked = await exactCopyProblem(context, found, [branchOf(item.key)])
  if (leaked) throw new FlowRefused(leaked.message)
  // The check can take minutes: a Send back or a close made meanwhile wins.
  refuseUnless(reload(context, found), 'waiting_validation', 'validation')
  try {
    // Merging the head whose checks passed: GitHub refuses when a push moved it since.
    await github.squashMerge(ref, prNumber, `${item.key}: ${item.title} (#${prNumber})`, headSha)
  } catch (error) {
    throw new FlowRefused(`GitHub did not merge ${project.repo}#${prNumber}: ${(error as Error).message}`)
  }
  updateWorkItem(context.db, item.id, { prMerged: true })
  endDone(context, found, by)
}

/** Retries the failed Phase: its Runs that ended well count, the rest run again. */
export async function retry(context: FlowContext, found: WorkItemWithProject) {
  refuseUnless(found, 'failed', 'a retry')
  const phaseRun = currentPhaseRun(context, found)
  if (phaseRun?.status !== 'failed' || phaseRun.completedAt) {
    return startPhase(context, found, found.item.phase, { force: true })
  }
  const running = updatePhaseRun(context.db, phaseRun.id, { status: 'running' })
  setFlow(context.db, found.item.id, 'running')
  if (running.starting) return beginPhase(context, reload(context, found), running)
  await drivePhase(context, reload(context, found), running)
}

/** Stops whatever the Work Item is doing and starts a Phase afresh, even one it went past. */
export async function runAgain(context: FlowContext, found: WorkItemWithProject, phase: PhaseKey) {
  if (found.item.status === 'closed') throw new FlowRefused(`${found.item.key} is closed.`)
  if (found.item.kind === 'skill' && skippedForSkill.includes(phase)) {
    throw new FlowRefused(`${found.item.key} runs a skill: it has no Triage, Spec or Plan.`)
  }
  const phaseRun = currentPhaseRun(context, found)
  if (phaseRun && activeStatuses.includes(phaseRun.status)) endPhaseRun(context.db, phaseRun.id, 'stopped')
  closeQuestionsOf(context.db, found.item.id)
  const replaced = activeRunsOfWorkItem(context.db, found.item.id)
  await replaceRuns(context, found, openPhase(context, found, phase, { force: true }), replaced)
}
