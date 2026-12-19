import { z } from 'zod'

export const runnerAuthKinds = ['api_key', 'subscription'] as const
export const runnerAuthKindSchema = z.enum(runnerAuthKinds)
export type RunnerAuthKind = z.infer<typeof runnerAuthKindSchema>

export const runnerSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  vendor: z.literal('claude'),
  authKind: runnerAuthKindSchema,
  concurrency: z.number().int().positive(),
  signInCommand: z.string().nullable(),
  createdAt: z.string(),
})
export type Runner = z.infer<typeof runnerSchema>

const runnerName = z.string().trim().min(1).max(80)
const concurrency = z.number().int().min(1).max(20)

export const createRunnerRequestSchema = z.discriminatedUnion('authKind', [
  z.object({ name: runnerName, authKind: z.literal('api_key'), apiKey: z.string().trim().min(1), concurrency }),
  z.object({ name: runnerName, authKind: z.literal('subscription'), concurrency }),
])
export type CreateRunnerRequest = z.infer<typeof createRunnerRequestSchema>

export const updateRunnerRequestSchema = z.object({
  name: runnerName.optional(),
  concurrency: concurrency.optional(),
  apiKey: z.string().trim().min(1).optional(),
})
export type UpdateRunnerRequest = z.infer<typeof updateRunnerRequestSchema>

export const runnerResponseSchema = z.object({ runner: runnerSchema })
export type RunnerResponse = z.infer<typeof runnerResponseSchema>

export const runnersResponseSchema = z.object({ runners: z.array(runnerSchema) })
export type RunnersResponse = z.infer<typeof runnersResponseSchema>
