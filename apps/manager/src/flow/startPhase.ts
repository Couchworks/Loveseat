import { phaseAfter, phaseOf, phaseOfRun, type PhaseKey } from '@loveseat/shared'
import type { PhaseRunRow } from '../db/schema.ts'
import { setFlow, type WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'
import { drivePhase, failPhase } from './drive.ts'
import { partsToBuild } from './partsToBuild.ts'
import { personaFor } from './personaFor.ts'
import { createPhaseRun, findPhaseRun, updatePhaseRun } from './phaseRuns.ts'
import { reload } from './reload.ts'
import { skillFor } from './skillFor.ts'
import { skipReason } from './skips.ts'

export type PhaseStart = { note?: string | null; noteBy?: string | null; loop?: number; force?: boolean }

/** Creates the attempt and moves the Work Item to it. It holds all `beginPhase` needs, so a start cut off can resume. */
export function openPhase(
  { db }: FlowContext,
  { item }: WorkItemWithProject,
  key: PhaseKey,
  { note = null, noteBy = null, loop = item.reviewLoop, force = false }: PhaseStart = {},
) {
  const starting = force ? 'forced' : 'unless_skipped'
  const phaseRun = createPhaseRun(db, { workItemId: item.id, phase: key, loop, note, noteBy, starting })
  setFlow(db, item.id, 'running', { phase: key })
  return phaseRun
}

/** Gets an open attempt under way, or records it skipped and goes on to the next Phase. */
export async function beginPhase(context: FlowContext, found: WorkItemWithProject, phaseRun: PhaseRunRow) {
  const { db } = context
  const { id, phase: key } = phaseRun
  // Each wait on GitHub leaves room for its issue to close or another attempt to replace it, which both stop it.
  const stopped = () => findPhaseRun(db, id)?.status !== 'running'
  const skipped = await skipReason(context, reload(context, found), phaseOf(key), phaseRun.starting === 'forced')
  if (stopped()) return
  if (skipped) {
    const endedAt = new Date().toISOString()
    updatePhaseRun(db, id, { status: 'skipped', skippedReason: skipped, endedAt, starting: null })
    return advance(context, reload(context, found), key)
  }

  const chosen = await personaFor(context, reload(context, found), key)
  if (stopped()) return
  const resolved = await skillFor(context, reload(context, found), key)
  if (stopped()) return
  const current = reload(context, found)
  // Left `starting`, so Retry resolves the skill again once a User fixed what the reason names.
  if ('problem' in resolved) return failPhase(context, current, phaseRun, resolved.problem)
  const { skill } = resolved
  const parts = key === 'implement' && current.item.kind !== 'skill' ? partsToBuild(db, current) : null
  const { pattern } = phaseOfRun({ phase: key, parts, skill })
  const step = pattern === 'panel' || pattern === 'review' || pattern === 'parts' ? 'panel' : 'lead'
  const begun = updatePhaseRun(db, id, { ...chosen, skill, parts, step, starting: null })
  if (pattern === 'human') {
    updatePhaseRun(db, id, { status: 'waiting_validation' })
    setFlow(db, found.item.id, 'waiting_validation', { phase: key, waitReason: validateReason(current) })
    await context.refresh(found.item.id)
    return
  }
  await drivePhase(context, current, begun)
}

function validateReason({ item }: WorkItemWithProject) {
  if (item.kind === 'skill' && !item.prNumber) {
    return "Validate the skill's work: Accept ends the Work Item done, or send it back with a note to run the skill again."
  }
  return 'Validate the work: Accept merges the pull request, or send it back to Implement with a note.'
}

export const startPhase = (
  context: FlowContext,
  found: WorkItemWithProject,
  key: PhaseKey,
  start?: PhaseStart,
): Promise<void> => beginPhase(context, found, openPhase(context, found, key, start))

/** Starts the Phase after `key`, or ends the Work Item done after the last. */
export async function advance(context: FlowContext, found: WorkItemWithProject, key: PhaseKey) {
  const next = phaseAfter(key)
  if (next) return startPhase(context, found, next.key)
  setFlow(context.db, found.item.id, 'done')
  await context.refresh(found.item.id)
}
