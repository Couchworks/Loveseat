import { z } from 'zod'
import { levels } from './flow/types.ts'
import { vendorSchema } from './runner.ts'
import { runEventSchema } from './transcript.ts'

export const runStatuses = ['queued', 'running', 'succeeded', 'failed', 'cancelled'] as const
export const runStatusSchema = z.enum(runStatuses)
export type RunStatus = z.infer<typeof runStatusSchema>

export const isRunActive = (status: RunStatus) => status === 'queued' || status === 'running'

export const runSchema = z.object({
  id: z.number().int(),
  runnerId: z.number().int().nullable(),
  runnerName: z.string().nullable(),
  workItemKey: z.string().nullable(),
  phaseRunId: z.number().int().nullable(),
  /** The Agent this Run played, such as `Lead` or `Simplest Planner`. */
  role: z.string().nullable(),
  /** The Persona that shaped that Agent, or that joined the Panel as it; then it is the `role` too. */
  persona: z.string().nullable(),
  step: z.enum(['panel', 'lead']).nullable(),
  /** The Part of a split Implement this Run builds. */
  part: z.object({ number: z.number().int(), title: z.string() }).nullable(),
  repo: z.string(),
  branch: z.string(),
  prompt: z.string(),
  vendor: vendorSchema,
  model: z.string(),
  level: z.enum(levels).nullable(),
  /** The reasoning effort it ran at; null left the CLI's default. */
  effort: z.string().nullable(),
  status: runStatusSchema,
  exitCode: z.number().int().nullable(),
  error: z.string().nullable(),
  costUsd: z.number().nullable(),
  inputTokens: z.number().int().nullable(),
  outputTokens: z.number().int().nullable(),
  durationMs: z.number().int().nullable(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
})
export type Run = z.infer<typeof runSchema>

export const createRunRequestSchema = z.object({
  runnerId: z.number().int(),
  repo: z
    .string()
    .trim()
    .regex(/^[\w.-]+\/[\w.-]+$/, 'Use owner/name'),
  branch: z
    .string()
    .trim()
    .regex(/^[\w./-]*$/, 'Not a branch name'),
  prompt: z.string().trim().min(1),
  model: z.string().trim().min(1),
})
export type CreateRunRequest = z.infer<typeof createRunRequestSchema>

export const attachmentSchema = z.object({
  id: z.number().int(),
  runId: z.number().int(),
  name: z.string(),
  /** Where the browser opens it: the Worker's public URL, or the manager's own route for a private file. */
  url: z.string(),
  contentType: z.string(),
  size: z.number().int(),
  createdAt: z.string(),
})
export type Attachment = z.infer<typeof attachmentSchema>

export const runResponseSchema = z.object({ run: runSchema, attachments: z.array(attachmentSchema) })
export type RunResponse = z.infer<typeof runResponseSchema>

export const runsQuerySchema = z.object({ before: z.coerce.number().int().positive().optional() })
export type RunsQuery = z.infer<typeof runsQuerySchema>

export const runsResponseSchema = z.object({
  runs: z.array(runSchema),
  /** The `before` of the next, older page; null when no older Run exists. */
  nextCursor: z.number().int().nullable(),
})
export type RunsResponse = z.infer<typeof runsResponseSchema>

export const activeRunsResponseSchema = z.object({ runs: z.array(runSchema) })
export type ActiveRunsResponse = z.infer<typeof activeRunsResponseSchema>

export const runStreamMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('entry'), event: runEventSchema }),
  z.object({ type: z.literal('status'), run: runSchema }),
])
export type RunStreamMessage = z.infer<typeof runStreamMessageSchema>
