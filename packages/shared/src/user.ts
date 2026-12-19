import { z } from 'zod'

export const userSchema = z.object({
  id: z.number().int(),
  githubId: z.number().int(),
  login: z.string(),
  name: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  createdAt: z.string(),
})
export type User = z.infer<typeof userSchema>
