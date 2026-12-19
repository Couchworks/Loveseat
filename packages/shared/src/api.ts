import { z } from 'zod'
import { userSchema } from './user.ts'

export const meResponseSchema = z.object({ user: userSchema })
export type MeResponse = z.infer<typeof meResponseSchema>

export const configResponseSchema = z.object({
  devLogin: z.boolean(),
  githubLogin: z.boolean(),
})
export type ConfigResponse = z.infer<typeof configResponseSchema>

export type ApiRoutes = {
  '/api/me': MeResponse
  '/api/config': ConfigResponse
}
export type ApiPath = keyof ApiRoutes
