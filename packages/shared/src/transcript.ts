import { z } from 'zod'
import { vendorSchema } from './runner.ts'

export const transcriptEntrySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('init'),
    /** Missing on entries recorded before Codex. */
    vendor: vendorSchema.optional(),
    model: z.string(),
    version: z.string().nullable(),
    cwd: z.string().nullable(),
    tools: z.array(z.string()),
  }),
  z.object({ kind: z.literal('system'), text: z.string() }),
  z.object({ kind: z.literal('text'), text: z.string() }),
  z.object({ kind: z.literal('thinking'), text: z.string() }),
  z.object({ kind: z.literal('tool_call'), id: z.string(), name: z.string(), input: z.unknown() }),
  z.object({ kind: z.literal('tool_result'), toolUseId: z.string(), content: z.string(), isError: z.boolean() }),
  z.object({
    kind: z.literal('result'),
    isError: z.boolean(),
    subtype: z.string(),
    text: z.string().nullable(),
    costUsd: z.number().nullable(),
    durationMs: z.number().nullable(),
    turns: z.number().nullable(),
    inputTokens: z.number(),
    outputTokens: z.number(),
    cacheReadTokens: z.number(),
    cacheWriteTokens: z.number(),
  }),
])
export type TranscriptEntry = z.infer<typeof transcriptEntrySchema>

export const runEventSchema = z.object({ seq: z.number().int(), at: z.string(), entry: transcriptEntrySchema })
export type RunEvent = z.infer<typeof runEventSchema>
