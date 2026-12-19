import { driveStep } from './step.ts'
import type { PatternRunner } from './pattern.ts'

export const solo: PatternRunner = (context, found, phase, phaseRun) => {
  const lead = driveStep(context, found, phaseRun, [phase.lead!], 'lead')
  return lead ? { lead: lead[0] } : 'waiting'
}
