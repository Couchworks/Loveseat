import { findingsOfPhaseRun } from '../findings.ts'
import { updatePhaseRun } from '../phaseRuns.ts'
import type { PatternRunner } from './pattern.ts'
import { driveStep } from './step.ts'

/** Review-and-triage: the Reviewers raise Findings, then the lead triages them; with no Findings, there is nothing to triage. */
export const review: PatternRunner = (context, found, phase, phaseRun) => {
  let current = phaseRun
  if (current.step === 'panel') {
    if (!driveStep(context, found, current, phase.panel, 'panel')) return 'waiting'
    if (findingsOfPhaseRun(context.db, current.id).length === 0) return { lead: null }
    current = updatePhaseRun(context.db, current.id, { step: 'lead' })
  }
  const lead = driveStep(context, found, current, [phase.lead!], 'lead')
  return lead ? { lead: lead[0] } : 'waiting'
}
