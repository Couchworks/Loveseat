import { findRunRow } from '../runs/store.ts'
import { answerQuestion, findQuestion } from '../workItems/questions.ts'
import { findWorkItem, setState } from '../workItems/store.ts'
import { answeredInInboxComment } from './comments.ts'
import { tryGitHub, type IntakeContext } from './context.ts'
import type { Refresh } from './report.ts'
import { RunRefused, startWorkItemRun } from './startRun.ts'

export class AnswerRefused extends Error {}

/** Records the answer and queues the next Run. From the Inbox, it also posts the answer on the issue. */
export async function answer(
  context: IntakeContext,
  refresh: Refresh,
  questionId: number,
  text: string,
  answeredBy: string,
  from: 'issue' | 'inbox',
) {
  const question = findQuestion(context.db, questionId)?.question
  const found = question && findWorkItem(context.db, question.workItemId)
  if (!question || !found) throw new AnswerRefused('No such Question.')
  if (!answerQuestion(context.db, question.id, text, answeredBy))
    throw new AnswerRefused('It is already answered, or its issue was closed.')
  const { item, project } = found

  if (from === 'inbox') {
    const issue = { installationId: project.installationId, repo: project.repo, issueNumber: item.issueNumber }
    await tryGitHub(context, `post the answer on ${item.key}`, (github) =>
      github.createComment(issue, answeredInInboxComment(item, question, text, answeredBy)),
    )
  }

  if (item.state === 'closed') return null
  const asking = question.runId ? findRunRow(context.db, question.runId) : null
  try {
    return startWorkItemRun(context, refresh, found, {
      runnerId: project.defaultRunnerId ?? asking?.runnerId,
      model: asking?.model,
    })
  } catch (error) {
    if (!(error instanceof RunRefused)) throw error
    console.warn(`Answered a Question of ${item.key}, but no Run started: ${error.message}`)
    setState(context.db, item.id, 'open')
    await refresh(item.id)
    return null
  }
}
