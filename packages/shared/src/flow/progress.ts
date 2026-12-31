import { z } from 'zod'
import { decisionSchema, severitySchema } from './fields.ts'
import { splitPartSchema } from './parts.ts'
import { phaseKeys } from './types.ts'

export const phaseKeySchema = z.enum(phaseKeys)

export const workItemStatuses = [
  'waiting_blocker',
  'running',
  'waiting_question',
  'waiting_gate',
  'waiting_validation',
  'failed',
  'done',
  'closed',
] as const
export const workItemStatusSchema = z.enum(workItemStatuses)
export type WorkItemStatus = z.infer<typeof workItemStatusSchema>

/** `sent_back` and `stopped` attempts were replaced by a later attempt of their Phase. */
export const phaseRunStatuses = [
  'running',
  'waiting_question',
  'waiting_gate',
  'waiting_validation',
  'failed',
  'done',
  'skipped',
  'sent_back',
  'stopped',
] as const
export const phaseRunStatusSchema = z.enum(phaseRunStatuses)
export type PhaseRunStatus = z.infer<typeof phaseRunStatusSchema>

export const phaseRunSchema = z.object({
  id: z.number().int(),
  phase: phaseKeySchema,
  attempt: z.number().int(),
  status: phaseRunStatusSchema,
  step: z.enum(['panel', 'lead']),
  loop: z.number().int(),
  /** Why this attempt started: a send-back note, a Run again, a Review's `fix`. */
  note: z.string().nullable(),
  noteBy: z.string().nullable(),
  skippedReason: z.string().nullable(),
  decidedBy: z.string().nullable(),
  /** The Parts an Implement attempt is split into, frozen when it started; null when it isn't split. */
  parts: z.array(splitPartSchema).nullable(),
  /** The name of the Persona chosen for this attempt. */
  persona: z.string().nullable(),
  /** The name of the skill a skill Work Item's Implement attempt runs, frozen when it started. */
  skill: z.string().nullable(),
  /** Which Personas were passed over, unknown or unread as it started, a line each. */
  personaNote: z.string().nullable(),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
})
export type PhaseRun = z.infer<typeof phaseRunSchema>

export const findingSchema = z.object({
  id: z.number().int(),
  phaseRunId: z.number().int(),
  runId: z.number().int(),
  raisedBy: z.string(),
  loop: z.number().int(),
  title: z.string(),
  body: z.string(),
  severity: severitySchema,
  file: z.string().nullable(),
  line: z.number().int().nullable(),
  decision: decisionSchema.nullable(),
  reason: z.string().nullable(),
})
export type Finding = z.infer<typeof findingSchema>

export const pullRequestSchema = z.object({ number: z.number().int(), url: z.string(), merged: z.boolean() })
export type PullRequest = z.infer<typeof pullRequestSchema>
