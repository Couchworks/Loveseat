import { z } from 'zod'
import { tracks } from './types.ts'

export const severities = ['low', 'medium', 'high'] as const
export const severitySchema = z.enum(severities)
export type Severity = z.infer<typeof severitySchema>

export const decisions = ['fix', 'dismiss'] as const
export const decisionSchema = z.enum(decisions)
export type Decision = z.infer<typeof decisionSchema>

export const noFields = z.object({}).strict()

export const triageFields = z.object({ track: z.enum(tracks) }).strict()

export const implementFields = z.object({ pullRequest: z.number().int().positive() }).strict()

export const raisedFindingSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    body: z.string().trim().min(1),
    severity: severitySchema,
    file: z.string().trim().min(1).optional(),
    line: z.number().int().positive().optional(),
  })
  .strict()
export type RaisedFinding = z.infer<typeof raisedFindingSchema>

export const reviewFields = z.object({ findings: z.array(raisedFindingSchema) }).strict()

export const triageDecisionSchema = z
  .object({ finding: z.number().int().positive(), decision: decisionSchema, reason: z.string().trim().min(1) })
  .strict()
export type TriageDecision = z.infer<typeof triageDecisionSchema>

export const triagedFields = z.object({ decisions: z.array(triageDecisionSchema) }).strict()
