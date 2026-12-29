import { z } from 'zod'
import { runnerSchema } from './runner.ts'
import {
  findingSchema,
  phaseKeySchema,
  phaseRunSchema,
  pullRequestSchema,
  workItemStatusSchema,
} from './flow/progress.ts'
import { tracks } from './flow/types.ts'
import { attachmentSchema, runSchema } from './run.ts'

/** A `skill` Work Item runs one of the repository's skills instead of a designed change; fixed when it is created. */
export const workItemKinds = ['change', 'skill'] as const
export const workItemKindSchema = z.enum(workItemKinds)
export type WorkItemKind = z.infer<typeof workItemKindSchema>

export const previewSources = ['ci', 'upload'] as const

/** Where its branch can be seen running: deployed by the Project's CI, or uploaded by a Showcaser. */
export const previewSchema = z.object({
  url: z.string(),
  source: z.enum(previewSources),
  /** The commit a CI Preview was deployed from; unknown for an upload. */
  sha: z.string().nullable(),
  at: z.string(),
})
export type Preview = z.infer<typeof previewSchema>

export const workItemSchema = z.object({
  id: z.number().int(),
  key: z.string(),
  projectKey: z.string(),
  repo: z.string(),
  issueNumber: z.number().int(),
  issueUrl: z.string(),
  title: z.string(),
  body: z.string(),
  phase: phaseKeySchema,
  status: workItemStatusSchema,
  /** What it waits for, or why its Phase failed. */
  waitReason: z.string().nullable(),
  kind: workItemKindSchema,
  track: z.enum(tracks).nullable(),
  reviewLoop: z.number().int(),
  pullRequest: pullRequestSchema.nullable(),
  preview: previewSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type WorkItem = z.infer<typeof workItemSchema>

export const contributionSchema = z.object({
  id: z.number().int(),
  runId: z.number().int(),
  phaseRunId: z.number().int().nullable(),
  role: z.string().nullable(),
  markdown: z.string(),
  outcome: z.string(),
  fields: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
})
export type Contribution = z.infer<typeof contributionSchema>

export const questionSchema = z.object({
  id: z.number().int(),
  workItemKey: z.string(),
  workItemTitle: z.string(),
  runId: z.number().int().nullable(),
  text: z.string(),
  answer: z.string().nullable(),
  answeredBy: z.string().nullable(),
  answeredAt: z.string().nullable(),
  closedAt: z.string().nullable(),
  askedAt: z.string(),
})
export type Question = z.infer<typeof questionSchema>

export const workItemsResponseSchema = z.object({ workItems: z.array(workItemSchema) })
export type WorkItemsResponse = z.infer<typeof workItemsResponseSchema>

export const workItemResponseSchema = z.object({
  workItem: workItemSchema,
  phaseRuns: z.array(phaseRunSchema),
  runs: z.array(runSchema),
  contributions: z.array(contributionSchema),
  questions: z.array(questionSchema),
  findings: z.array(findingSchema),
  attachments: z.array(attachmentSchema),
})
export type WorkItemResponse = z.infer<typeof workItemResponseSchema>

export const sendBackRequestSchema = z.object({ note: z.string().trim().min(1) })
export type SendBackRequest = z.infer<typeof sendBackRequestSchema>

export const runAgainRequestSchema = z.object({ phase: phaseKeySchema })
export type RunAgainRequest = z.infer<typeof runAgainRequestSchema>

export const questionsResponseSchema = z.object({ questions: z.array(questionSchema) })
export type QuestionsResponse = z.infer<typeof questionsResponseSchema>

export const answerQuestionRequestSchema = z.object({ answer: z.string().trim().min(1) })
export type AnswerQuestionRequest = z.infer<typeof answerQuestionRequestSchema>

export const questionResponseSchema = z.object({ question: questionSchema })
export type QuestionResponse = z.infer<typeof questionResponseSchema>

export const inboxKinds = ['question', 'gate', 'validate', 'failed'] as const
export const inboxKindSchema = z.enum(inboxKinds)
export type InboxKind = z.infer<typeof inboxKindSchema>

export const inboxItemSchema = z.object({
  id: z.string(),
  kind: inboxKindSchema,
  workItem: workItemSchema,
  since: z.string(),
  question: questionSchema.nullable(),
})
export type InboxItem = z.infer<typeof inboxItemSchema>

export const inboxResponseSchema = z.object({
  items: z.array(inboxItemSchema),
  /** Subscription Runners a Project uses that are signed out: their Runs fail until someone signs them in. */
  runnersToSignIn: z.array(runnerSchema),
})
export type InboxResponse = z.infer<typeof inboxResponseSchema>
