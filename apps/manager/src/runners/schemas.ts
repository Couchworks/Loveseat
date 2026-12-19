import type { CreateRunnerRequest, UpdateRunnerRequest } from '@sofa-lite/shared'
import { z } from 'zod'

// The manager can't load runtime code from @sofa-lite/shared, so these mirror its schemas and are checked against its types.
const name = z.string().trim().min(1).max(80)
const concurrency = z.number().int().min(1).max(20)
const apiKey = z.string().trim().min(1)

export const createRunnerBody: z.ZodType<CreateRunnerRequest> = z.discriminatedUnion('authKind', [
  z.object({ name, authKind: z.literal('api_key'), apiKey, concurrency }),
  z.object({ name, authKind: z.literal('subscription'), concurrency }),
])

export const updateRunnerBody: z.ZodType<UpdateRunnerRequest> = z.object({
  name: name.optional(),
  concurrency: concurrency.optional(),
  apiKey: apiKey.optional(),
})
