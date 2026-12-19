import { updatePhaseRun } from '../phaseRuns.ts'
import type { PatternRunner } from './pattern.ts'
import { driveStep } from './step.ts'

/** Panel + Synthesis: the Panel's Runs side by side, then the lead's, whose brief carries their Contributions. */
export const panel: PatternRunner = (context, found, phase, phaseRun) => {
  let current = phaseRun
  if (current.step === 'panel') {
    if (!driveStep(context, found, current, phase.panel, 'panel')) return 'waiting'
    current = updatePhaseRun(context.db, current.id, { step: 'lead' })
  }
  const lead = driveStep(context, found, current, [phase.lead!], 'lead')
  return lead ? { lead: lead[0] } : 'waiting'
}
