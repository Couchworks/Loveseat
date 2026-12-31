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

/** A skill may change nothing in the repository, so it may open no pull request; the key is still required. */
export const skillFields = z.object({ pullRequest: z.number().int().positive().nullable() }).strict()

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

export const checkResults = ['pass', 'fail', 'not_checked'] as const
export const checkResultSchema = z.enum(checkResults)
export type CheckResult = z.infer<typeof checkResultSchema>

export const validationCheckSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    steps: z.array(z.string().trim().min(1)).min(1),
    expected: z.string().trim().min(1),
    /** The public URL of a screenshot uploaded with attachment_upload_url. */
    screenshot: z.url().nullable(),
    /** The public URL of a video uploaded with attachment_upload_url; guides from before videos have none. */
    video: z.url().nullable().default(null),
    result: checkResultSchema,
    note: z.string().trim().default(''),
  })
  .strict()
export type ValidationCheck = z.infer<typeof validationCheckSchema>

/** The Validation guide: what the Showcaser checked in the Preview or captures, for the User who validates. */
export const showcaseFields = z
  .object({ preview: z.url().nullable(), checks: z.array(validationCheckSchema).min(1) })
  .strict()
export type ValidationGuide = z.infer<typeof showcaseFields>
