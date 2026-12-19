import { z } from 'zod'
import type { CreateRunRequest, RunResponse, RunsResponse } from './run.ts'
import type { CreateRunnerRequest, RunnerResponse, RunnersResponse, UpdateRunnerRequest } from './runner.ts'
import { userSchema } from './user.ts'

export const meResponseSchema = z.object({ user: userSchema })
export type MeResponse = z.infer<typeof meResponseSchema>

export const configResponseSchema = z.object({
  devLogin: z.boolean(),
  githubLogin: z.boolean(),
})
export type ConfigResponse = z.infer<typeof configResponseSchema>

export type OkResponse = { ok: true }

type Route<Response, Body = never> = { response: Response; body: Body }

// `GET /api/runs/:id/events` is a Server-Sent Events stream of `RunStreamMessage`s, so it is not listed.
export type ApiRoutes = {
  'GET /api/me': Route<MeResponse>
  'GET /api/config': Route<ConfigResponse>
  'GET /api/runners': Route<RunnersResponse>
  'POST /api/runners': Route<RunnerResponse, CreateRunnerRequest>
  'PATCH /api/runners/:id': Route<RunnerResponse, UpdateRunnerRequest>
  'DELETE /api/runners/:id': Route<OkResponse>
  'GET /api/runs': Route<RunsResponse>
  'POST /api/runs': Route<RunResponse, CreateRunRequest>
  'GET /api/runs/:id': Route<RunResponse>
  'POST /api/runs/:id/cancel': Route<RunResponse>
}
export type ApiRoute = keyof ApiRoutes
