import { projectsOfRepo } from '../projects/store.ts'
import { openQuestionOf } from '../workItems/questions.ts'
import { createWorkItem, findWorkItemOfIssue, setState, updateWorkItem } from '../workItems/store.ts'
import { answer } from './answer.ts'
import type { IntakeContext } from './context.ts'
import type { Refresh } from './report.ts'

type Issue = { number: number; title: string; body?: string | null }

export function issueLabeled(context: IntakeContext, repo: string, label: string, issue: Issue) {
  const project = projectsOfRepo(context.db, repo).find((one) => one.label.toLowerCase() === label.toLowerCase())
  if (!project) return null
  return createWorkItem(context.db, project, { number: issue.number, title: issue.title, body: issue.body ?? null })
}

const itemsOfIssue = (context: IntakeContext, repo: string, issueNumber: number) =>
  projectsOfRepo(context.db, repo).flatMap((project) => findWorkItemOfIssue(context.db, project, issueNumber) ?? [])

export async function issueClosed(context: IntakeContext, refresh: Refresh, repo: string, issueNumber: number) {
  for (const item of itemsOfIssue(context, repo, issueNumber)) {
    setState(context.db, item.id, 'closed')
    await refresh(item.id)
  }
}

export function issueEdited(context: IntakeContext, repo: string, issue: Issue) {
  for (const item of itemsOfIssue(context, repo, issue.number)) {
    updateWorkItem(context.db, item.id, { title: issue.title, body: issue.body ?? '' })
  }
}

export async function issueCommented(
  context: IntakeContext,
  refresh: Refresh,
  repo: string,
  issueNumber: number,
  comment: { body: string; login: string },
) {
  const question = itemsOfIssue(context, repo, issueNumber)
    .map((item) => openQuestionOf(context.db, item.id))
    .find((open) => open !== null)
  if (!question) return null
  return answer(context, refresh, question.id, comment.body, comment.login, 'issue')
}
