import type { FlowContext } from '../flow/context.ts'
import { answered } from '../flow/lifecycle.ts'
import { answerQuestion, findQuestion } from '../workItems/questions.ts'
import { findWorkItem } from '../workItems/store.ts'
import { answeredInInboxComment } from './comments.ts'
import { tryGitHub } from './context.ts'

export class AnswerRefused extends Error {}

/** Records the answer and resumes the Phase that asked. From the Inbox, it also posts the answer on the issue. */
export async function answer(
  context: FlowContext,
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
  await answered(context, found, question)
}
