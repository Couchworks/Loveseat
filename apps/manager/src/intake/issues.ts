import { skillSlugs } from '@loveseat/shared'
import type { FlowContext } from '../flow/context.ts'
import { closed, reopened } from '../flow/lifecycle.ts'
import { startPhase } from '../flow/startPhase.ts'
import { projectsOfRepo } from '../projects/store.ts'
import { openQuestionOf } from '../workItems/questions.ts'
import { createWorkItem, findWorkItem, findWorkItemOfIssue, setLabels, updateWorkItem } from '../workItems/store.ts'
import { answer } from './answer.ts'

type Label = { name: string }
type Issue = { number: number; title: string; body?: string | null; labels?: Label[] }

const sameLabel = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
const withLabel = (labels: string[], label: string) =>
  labels.some((one) => sameLabel(one, label)) ? labels : [...labels, label]
const withoutLabel = (labels: string[], label: string) => labels.filter((one) => !sameLabel(one, label))

/**
 * Every Work Item of the issue gets the label, and the Project it belongs to a new Work Item, which starts its Flow at
 * Triage at once.
 */
export async function issueLabeled(context: FlowContext, repo: string, label: string, issue: Issue) {
  for (const { item } of projectItemsOfIssue(context, repo, issue.number)) {
    setLabels(context.db, item.id, withLabel(item.labels, label))
  }
  const project = projectsOfRepo(context.db, repo).find((one) => sameLabel(one.label, label))
  if (!project) return null
  const labels = withLabel(
    (issue.labels ?? []).map(({ name }) => name),
    label,
  )
  const kind = skillSlugs(labels).length > 0 ? 'skill' : 'change'
  const issueOf = { number: issue.number, title: issue.title, body: issue.body ?? null, labels }
  const item = createWorkItem(context.db, project, issueOf, kind)
  if (item) await startPhase(context, findWorkItem(context.db, item.id)!, 'triage')
  return item
}

export function issueUnlabeled(context: FlowContext, repo: string, label: string, issueNumber: number) {
  for (const { item } of projectItemsOfIssue(context, repo, issueNumber)) {
    setLabels(context.db, item.id, withoutLabel(item.labels, label))
  }
}

const projectItemsOfIssue = (context: FlowContext, repo: string, issueNumber: number) =>
  projectsOfRepo(context.db, repo).flatMap((project) => {
    const item = findWorkItemOfIssue(context.db, project, issueNumber)
    return item ? [{ item, project }] : []
  })

export async function issueClosed(context: FlowContext, repo: string, issueNumber: number) {
  for (const found of projectItemsOfIssue(context, repo, issueNumber)) await closed(context, found)
}

/** Resumes a closed Work Item, while its issue still has the Project's label. */
export async function issueReopened(context: FlowContext, repo: string, issue: { number: number; labels?: Label[] }) {
  const labels = (issue.labels ?? []).map((label) => label.name.toLowerCase())
  for (const found of projectItemsOfIssue(context, repo, issue.number)) {
    if (labels.includes(found.project.label.toLowerCase())) await reopened(context, found)
  }
}

export function issueEdited(
  context: FlowContext,
  repo: string,
  issueNumber: number,
  changed: { title?: string; body?: string },
) {
  for (const { item } of projectItemsOfIssue(context, repo, issueNumber)) updateWorkItem(context.db, item.id, changed)
}

export async function issueCommented(
  context: FlowContext,
  repo: string,
  issueNumber: number,
  comment: { body: string; login: string },
) {
  const question = projectItemsOfIssue(context, repo, issueNumber)
    .map(({ item }) => openQuestionOf(context.db, item.id))
    .find((open) => open !== null)
  if (!question) return
  await answer(context, question.id, comment.body, comment.login, 'issue')
}
