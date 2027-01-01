import { z } from 'zod'

export const vendors = ['claude', 'codex'] as const
export const vendorSchema = z.enum(vendors)
export type Vendor = z.infer<typeof vendorSchema>

export const runnerAuthKinds = ['api_key', 'subscription'] as const
export const runnerAuthKindSchema = z.enum(runnerAuthKinds)
export type RunnerAuthKind = z.infer<typeof runnerAuthKindSchema>

export const signInStates = ['signed_in', 'signed_out', 'unknown'] as const
export const signInStateSchema = z.enum(signInStates)
export type SignInState = z.infer<typeof signInStateSchema>

/** What the last check of a subscription Runner's volume found; `unknown` when the check itself failed. */
export const signInSchema = z.object({
  state: signInStateSchema,
  /** Claude Code reports when its sign-in ends; Codex doesn't. */
  expiresAt: z.string().nullable(),
  checkedAt: z.string(),
})
export type SignIn = z.infer<typeof signInSchema>

export const runnerSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  vendor: vendorSchema,
  authKind: runnerAuthKindSchema,
  concurrency: z.number().int().positive(),
  signInCommand: z.string().nullable(),
  /** Null for an API key Runner, or before its first check. */
  signIn: signInSchema.nullable(),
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

export const runnersResponseSchema = z.object({
  runners: z.array(runnerSchema),
  /** The site default, used by Projects with no Runner of their own. */
  defaultRunnerId: z.number().int().nullable(),
})
export type RunnersResponse = z.infer<typeof runnersResponseSchema>

export const siteDefaultRunnerRequestSchema = z.object({ runnerId: z.number().int().positive().nullable() })
export type SiteDefaultRunnerRequest = z.infer<typeof siteDefaultRunnerRequestSchema>

export const siteDefaultRunnerResponseSchema = z.object({ defaultRunnerId: z.number().int().nullable() })
export type SiteDefaultRunnerResponse = z.infer<typeof siteDefaultRunnerResponseSchema>
