import { z } from 'zod'
import { runSchema } from './run.ts'

export const workItemStates = ['open', 'running', 'waiting', 'done', 'closed'] as const
export const workItemStateSchema = z.enum(workItemStates)
export type WorkItemState = z.infer<typeof workItemStateSchema>

export const workItemSchema = z.object({
  id: z.number().int(),
  key: z.string(),
  projectKey: z.string(),
  repo: z.string(),
  issueNumber: z.number().int(),
  issueUrl: z.string(),
  title: z.string(),
  body: z.string(),
  state: workItemStateSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type WorkItem = z.infer<typeof workItemSchema>

export const contributionOutcomes = ['done', 'blocked'] as const
export const contributionOutcomeSchema = z.enum(contributionOutcomes)
export type ContributionOutcome = z.infer<typeof contributionOutcomeSchema>

export const contributionSchema = z.object({
  id: z.number().int(),
  runId: z.number().int(),
  markdown: z.string(),
  outcome: contributionOutcomeSchema,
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
  runs: z.array(runSchema),
  contributions: z.array(contributionSchema),
  questions: z.array(questionSchema),
})
export type WorkItemResponse = z.infer<typeof workItemResponseSchema>

export const startWorkItemRunRequestSchema = z.object({
  runnerId: z.number().int().optional(),
  model: z.string().trim().min(1).optional(),
})
export type StartWorkItemRunRequest = z.infer<typeof startWorkItemRunRequestSchema>

export const questionsResponseSchema = z.object({ questions: z.array(questionSchema) })
export type QuestionsResponse = z.infer<typeof questionsResponseSchema>

export const answerQuestionRequestSchema = z.object({ answer: z.string().trim().min(1) })
export type AnswerQuestionRequest = z.infer<typeof answerQuestionRequestSchema>

export const questionResponseSchema = z.object({ question: questionSchema })
export type QuestionResponse = z.infer<typeof questionResponseSchema>
