import { projectsOfRepo } from '../projects/store.ts'
import { activeRunsOfWorkItem } from '../runs/store.ts'
import { closeQuestionsOf, openQuestionOf } from '../workItems/questions.ts'
import { createWorkItem, findWorkItemOfIssue, setState, updateWorkItem } from '../workItems/store.ts'
import { answer } from './answer.ts'
import type { IntakeContext } from './context.ts'
import type { Refresh } from './report.ts'

type Issue = { number: number; title: string; body?: string | null }
type Label = { name: string }

export function issueLabeled(context: IntakeContext, repo: string, label: string, issue: Issue) {
  const project = projectsOfRepo(context.db, repo).find((one) => one.label.toLowerCase() === label.toLowerCase())
  if (!project) return null
  return createWorkItem(context.db, project, { number: issue.number, title: issue.title, body: issue.body ?? null })
}

const projectItemsOfIssue = (context: IntakeContext, repo: string, issueNumber: number) =>
  projectsOfRepo(context.db, repo).flatMap((project) => {
    const item = findWorkItemOfIssue(context.db, project, issueNumber)
    return item ? [{ item, project }] : []
  })

const itemsOfIssue = (context: IntakeContext, repo: string, issueNumber: number) =>
  projectItemsOfIssue(context, repo, issueNumber).map(({ item }) => item)

/** Stops the Work Item's Runs and closes its open Questions, so a later reply starts nothing. */
export async function issueClosed(context: IntakeContext, refresh: Refresh, repo: string, issueNumber: number) {
  for (const item of itemsOfIssue(context, repo, issueNumber)) {
    setState(context.db, item.id, 'closed')
    closeQuestionsOf(context.db, item.id)
    for (const run of activeRunsOfWorkItem(context.db, item.id)) await context.cancel(run.id)
    await refresh(item.id)
  }
}

/** Opens a closed Work Item again, while its issue still has the Project's label. */
export async function issueReopened(
  context: IntakeContext,
  refresh: Refresh,
  repo: string,
  issue: { number: number; labels?: Label[] },
) {
  const labels = (issue.labels ?? []).map((label) => label.name.toLowerCase())
  for (const { item, project } of projectItemsOfIssue(context, repo, issue.number)) {
    if (item.state !== 'closed' || !labels.includes(project.label.toLowerCase())) continue
    setState(context.db, item.id, 'open')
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
