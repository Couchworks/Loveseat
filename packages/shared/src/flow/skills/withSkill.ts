import { skillRunner } from '../agents.ts'
import { contract } from '../contract.ts'
import { skillFields } from '../fields.ts'
import { skillInstructions } from '../instructions.ts'
import type { Phase } from '../types.ts'

/** A skill Work Item's Implement: one Skill Runner, never split, that may finish without a pull request. */
export const withSkill = (phase: Phase): Phase => ({
  ...phase,
  pattern: 'solo',
  instructions: skillInstructions,
  leadInstructions: null,
  lead: skillRunner,
  panel: [],
  finish: { lead: contract('implemented', skillFields, { pullRequest: 12 }), panel: null },
})
