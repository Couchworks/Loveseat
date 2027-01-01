import { z } from 'zod'
import type { SkillsResponse } from './flow/skills/skill.ts'
import type {
  CreateProjectRequest,
  DeleteProjectQuery,
  GitHubResponse,
  PersonasResponse,
  ProjectResponse,
  ProjectsResponse,
  UpdateProjectRequest,
} from './project.ts'
import type { ActiveRunsResponse, CreateRunRequest, RunResponse, RunsQuery, RunsResponse } from './run.ts'
import type {
  CreateRunnerRequest,
  RunnerResponse,
  RunnersResponse,
  SiteDefaultRunnerRequest,
  SiteDefaultRunnerResponse,
  UpdateRunnerRequest,
} from './runner.ts'
import { vendorSchema } from './runner.ts'
import { userSchema } from './user.ts'
import type {
  AnswerQuestionRequest,
  InboxResponse,
  QuestionResponse,
  QuestionsResponse,
  RunAgainRequest,
  SendBackRequest,
  WorkItemResponse,
  WorkItemsResponse,
} from './workItem.ts'

export const meResponseSchema = z.object({ user: userSchema })
export type MeResponse = z.infer<typeof meResponseSchema>

export const configResponseSchema = z.object({
  devLogin: z.boolean(),
  githubLogin: z.boolean(),
  /** The model each Agent Level runs on, for each vendor. */
  models: z.record(vendorSchema, z.object({ easy: z.string(), medium: z.string(), hard: z.string() })),
})
export type ConfigResponse = z.infer<typeof configResponseSchema>

export type OkResponse = { ok: true }

type Route<Response, Body = never, Query = never> = { response: Response; body: Body; query: Query }

// `GET /api/runs/:id/events` is a Server-Sent Events stream of `RunStreamMessage`s, so it is not listed.
// Nor is `GET /api/attachments/:id/content`: it serves a private attachment's bytes, which `<img>` and `<video>` open.
export type ApiRoutes = {
  'GET /api/me': Route<MeResponse>
  'GET /api/config': Route<ConfigResponse>
  'GET /api/runners': Route<RunnersResponse>
  'POST /api/runners': Route<RunnerResponse, CreateRunnerRequest>
  'PUT /api/runners/default': Route<SiteDefaultRunnerResponse, SiteDefaultRunnerRequest>
  'PATCH /api/runners/:id': Route<RunnerResponse, UpdateRunnerRequest>
  'DELETE /api/runners/:id': Route<OkResponse>
  'POST /api/runners/:id/check': Route<RunnerResponse>
  'GET /api/runs': Route<RunsResponse, never, RunsQuery>
  'GET /api/runs/active': Route<ActiveRunsResponse>
  'POST /api/runs': Route<RunResponse, CreateRunRequest>
  'GET /api/runs/:id': Route<RunResponse>
  'POST /api/runs/:id/cancel': Route<RunResponse>
  'GET /api/github': Route<GitHubResponse>
  'POST /api/github/refresh': Route<GitHubResponse>
  'GET /api/projects': Route<ProjectsResponse>
  'POST /api/projects': Route<ProjectResponse, CreateProjectRequest>
  'GET /api/projects/:key': Route<ProjectResponse>
  'PATCH /api/projects/:key': Route<ProjectResponse, UpdateProjectRequest>
  'DELETE /api/projects/:key': Route<OkResponse, never, DeleteProjectQuery>
  'POST /api/projects/:key/files/refresh': Route<ProjectResponse>
  'GET /api/projects/:key/personas': Route<PersonasResponse>
  'GET /api/projects/:key/skills': Route<SkillsResponse>
  'GET /api/work-items': Route<WorkItemsResponse>
  'GET /api/projects/:key/work-items': Route<WorkItemsResponse>
  'GET /api/work-items/:key': Route<WorkItemResponse>
  'POST /api/work-items/:key/approve': Route<WorkItemResponse>
  'POST /api/work-items/:key/send-back': Route<WorkItemResponse, SendBackRequest>
  'POST /api/work-items/:key/accept': Route<WorkItemResponse>
  'POST /api/work-items/:key/retry': Route<WorkItemResponse>
  'POST /api/work-items/:key/run-again': Route<WorkItemResponse, RunAgainRequest>
  'GET /api/inbox': Route<InboxResponse>
  'GET /api/questions': Route<QuestionsResponse>
  'POST /api/questions/:id/answer': Route<QuestionResponse, AnswerQuestionRequest>
}
export type ApiRoute = keyof ApiRoutes
