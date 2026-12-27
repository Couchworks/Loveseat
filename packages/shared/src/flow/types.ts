import type { z } from 'zod'
import type { Persona } from './personas/persona.ts'

export const phaseKeys = ['triage', 'spec', 'plan', 'implement', 'review', 'integrate', 'showcase', 'validate'] as const
export type PhaseKey = (typeof phaseKeys)[number]

export const levels = ['easy', 'medium', 'hard'] as const
export type Level = (typeof levels)[number]

export const tracks = ['small', 'full'] as const
export type Track = (typeof tracks)[number]

export type Gate = 'auto' | 'approve'

/** `human` has no Runs: a User decides it. */
export type Pattern = 'solo' | 'panel' | 'review' | 'parts' | 'human'

/** A Panel's Runs work side by side; the lead's Run comes after them, or alone in a Solo Phase. */
export type Step = 'panel' | 'lead'

export type Agent = {
  name: string
  level: Level
  instructions: string
  /** The expertise its brief adds, when a Persona shapes it or is this Agent. */
  persona?: Persona
}

export type FinishContract = {
  /** `blocked` is always allowed too, and needs no fields. */
  outcomes: readonly [string, ...string[]]
  fields: z.ZodObject
  /** Fields that pass, shown to the agent in its brief. */
  example: Record<string, unknown>
}

export type Phase = {
  key: PhaseKey
  name: string
  pattern: Pattern
  gate: Gate
  instructions: string
  /** What the lead does after a Panel, when it differs from the Panel's work. */
  leadInstructions: string | null
  lead: Agent | null
  panel: Agent[]
  mayAsk: boolean
  skippedOnSmallTrack: boolean
  finish: { lead: FinishContract; panel: FinishContract | null } | null
}

export type Flow = Phase[]
