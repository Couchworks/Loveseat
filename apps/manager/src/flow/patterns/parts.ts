import { partProgressOf, readyParts } from '@loveseat/shared'
import { partRunsOf } from '../../runs/partRuns.ts'
import { updatePhaseRun } from '../phaseRuns.ts'
import { queueRun } from '../queueRun.ts'
import type { PatternRunner } from './pattern.ts'
import { driveStep } from './step.ts'

/**
 * Parts, then an Integrator: a Builder per Part once the Parts it builds on are done, then the Integrator merges them.
 * On Retry, a Part whose latest Run failed, blocked or was stopped is ready again; done Parts and those under way stay.
 */
export const parts: PatternRunner = (context, found, phase, phaseRun) => {
  // No `await` in here: two Runs ending together must not both see a Part ready and queue it twice.
  let current = phaseRun
  if (current.step === 'panel') {
    const progress = partProgressOf(current.parts!, partRunsOf(context.db, current.id))
    for (const part of readyParts(progress)) queueRun(context, found, current, phase.panel[0], 'panel', part)
    if (!progress.parts.every(({ status }) => status === 'done')) return 'waiting'
    current = updatePhaseRun(context.db, current.id, { step: 'lead' })
  }
  const lead = driveStep(context, found, current, [phase.lead!], 'lead')
  return lead ? { lead: lead[0] } : 'waiting'
}
