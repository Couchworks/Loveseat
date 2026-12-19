import { z } from 'zod'

export const vendors = ['claude', 'codex'] as const
export const vendorSchema = z.enum(vendors)
export type Vendor = z.infer<typeof vendorSchema>

export const runnerAuthKinds = ['api_key', 'subscription'] as const
export const runnerAuthKindSchema = z.enum(runnerAuthKinds)
export type RunnerAuthKind = z.infer<typeof runnerAuthKindSchema>

export const runnerSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  vendor: vendorSchema,
  authKind: runnerAuthKindSchema,
  concurrency: z.number().int().positive(),
  signInCommand: z.string().nullable(),
  createdAt: z.string(),
})
export type Runner = z.infer<typeof runnerSchema>

const runnerName = z.string().trim().min(1).max(80)
const concurrency = z.number().int().min(1).max(20)

/** Codex rotates a ChatGPT sign-in's refresh token as it uses it, so two Runs at once would sign each other out. */
export const runsOneAtOnce = (vendor: Vendor, authKind: RunnerAuthKind) =>
  vendor === 'codex' && authKind === 'subscription'

const vendor = vendorSchema.default('claude')

export const createRunnerRequestSchema = z
  .discriminatedUnion('authKind', [
    z.object({
      name: runnerName,
      vendor,
      authKind: z.literal('api_key'),
      apiKey: z.string().trim().min(1),
      concurrency,
    }),
    z.object({ name: runnerName, vendor, authKind: z.literal('subscription'), concurrency }),
  ])
  .refine((request) => !runsOneAtOnce(request.vendor, request.authKind) || request.concurrency === 1, {
    message: 'A Codex Runner on a ChatGPT subscription runs one Run at once.',
    path: ['concurrency'],
  })
export type CreateRunnerRequest = z.input<typeof createRunnerRequestSchema>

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
