import type { Question } from '@sofa-lite/shared'
import { and, asc, desc, eq, isNull } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { questions, workItems, type QuestionRow, type WorkItemRow } from '../db/schema.ts'

type QuestionWithItem = { question: QuestionRow; item: WorkItemRow }

export const toQuestion = ({ question, item }: QuestionWithItem): Question => ({
  id: question.id,
  workItemKey: item.key,
  workItemTitle: item.title,
  runId: question.runId,
  text: question.text,
  answer: question.answer,
  answeredBy: question.answeredBy,
  answeredAt: question.answeredAt,
  askedAt: question.askedAt,
})

const withItem = (db: Db) =>
  db
    .select({ question: questions, item: workItems })
    .from(questions)
    .innerJoin(workItems, eq(workItems.id, questions.workItemId))

export const questionsOf = (db: Db, workItemId: number) =>
  withItem(db).where(eq(questions.workItemId, workItemId)).orderBy(asc(questions.id)).all()

export const openQuestions = (db: Db) => withItem(db).where(isNull(questions.answer)).orderBy(desc(questions.id)).all()

export const findQuestion = (db: Db, id: number) => withItem(db).where(eq(questions.id, id)).get() ?? null

export const openQuestionOf = (db: Db, workItemId: number) =>
  db
    .select()
    .from(questions)
    .where(and(eq(questions.workItemId, workItemId), isNull(questions.answer)))
    .orderBy(desc(questions.id))
    .get() ?? null

export const questionOfRun = (db: Db, runId: number) =>
  db.select().from(questions).where(eq(questions.runId, runId)).get() ?? null

export const createQuestion = (db: Db, workItemId: number, runId: number, text: string) =>
  db.insert(questions).values({ workItemId, runId, text }).returning().get()

export const setQuestionComment = (db: Db, id: number, issueCommentId: number) =>
  db.update(questions).set({ issueCommentId }).where(eq(questions.id, id)).run()

/** Records the answer unless the Question already has one; returns whether it did. */
export const answerQuestion = (db: Db, id: number, answer: string, answeredBy: string) =>
  db
    .update(questions)
    .set({ answer, answeredBy, answeredAt: new Date().toISOString() })
    .where(and(eq(questions.id, id), isNull(questions.answer)))
    .run().changes > 0
