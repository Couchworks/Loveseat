import { answerQuestionRequestSchema, type QuestionResponse, type QuestionsResponse } from '@sofa-lite/shared'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import { AnswerRefused } from '../intake/answer.ts'
import type { Intake } from '../intake/intake.ts'
import { idParam, jsonBody } from '../validation.ts'
import { findQuestion, openQuestions, toQuestion } from './questions.ts'

export function questionRoutes(db: Db, intake: Intake) {
  const routes = new Hono<AuthEnv>()

  routes.get('/', (c) => c.json<QuestionsResponse>({ questions: openQuestions(db).map(toQuestion) }))

  routes.post('/:id/answer', jsonBody(answerQuestionRequestSchema), async (c) => {
    const id = idParam(c.req.param('id')) ?? 0
    try {
      await intake.answer(id, c.req.valid('json').answer, c.var.user.login)
    } catch (error) {
      if (error instanceof AnswerRefused) return c.json({ error: error.message }, 409)
      throw error
    }
    return c.json<QuestionResponse>({ question: toQuestion(findQuestion(db, id)!) })
  })

  return routes
}
