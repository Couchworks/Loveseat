import type { Question } from '@loveseat/shared'
import { refused } from '../problem'
import { now } from '../time'
import type { SampleHandlers, SampleStore } from '../types'

const isOpen = (question: Question) => question.answer === null && question.closedAt === null

/** Open Questions, the newest first, with the Work Item each belongs to. */
export const openQuestions = (store: SampleStore) =>
  store.workItems
    .flatMap((sample) => sample.questions.filter(isOpen).map((question) => ({ sample, question })))
    .sort((a, b) => b.question.id - a.question.id)

export const questionHandlers: Pick<SampleHandlers, 'GET /api/questions' | 'POST /api/questions/:id/answer'> = {
  'GET /api/questions': (store) => ({ questions: openQuestions(store).map(({ question }) => question) }),
  'POST /api/questions/:id/answer': (store, { params, body }) => {
    const sample = store.workItems.find((one) => one.questions.some((question) => question.id === Number(params.id)))
    const question = sample?.questions.find((one) => one.id === Number(params.id))
    if (!sample || !question) throw refused('No such Question.')
    if (!isOpen(question)) throw refused('It is already answered, or its issue was closed.')
    Object.assign(question, { answer: body.answer, answeredBy: store.user.login, answeredAt: now() })
    if (sample.workItem.status === 'waiting_question') {
      const phaseRun = sample.phaseRuns.filter((one) => one.phase === sample.workItem.phase).at(-1)
      if (phaseRun?.status === 'waiting_question') phaseRun.status = 'running'
      Object.assign(sample.workItem, { status: 'running', waitReason: null, updatedAt: now() })
    }
    return { question }
  },
}
