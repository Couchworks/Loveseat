import type { CreateRunRequest } from '@sofa-lite/shared'
import { z } from 'zod'

// Mirrors createRunRequestSchema in @sofa-lite/shared; see runners/schemas.ts for why.
export const createRunBody: z.ZodType<CreateRunRequest> = z.object({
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
