import type { ContributionOutcome } from '@sofa-lite/shared'
import type { RunRow } from '../db/schema.ts'
import { contributionOfRun, contributionsOf, createContribution } from '../workItems/contributions.ts'
import { createQuestion, questionOfRun, questionsOf, setQuestionComment } from '../workItems/questions.ts'
import { findWorkItem, setState } from '../workItems/store.ts'
import { questionComment } from './comments.ts'
import { tryGitHub, type IntakeContext } from './context.ts'
import type { Refresh } from './report.ts'

export class ToolRefused extends Error {}

function workItemOf(context: IntakeContext, run: RunRow) {
  const found = run.workItemId ? findWorkItem(context.db, run.workItemId) : null
  if (!found) throw new ToolRefused('This Run has no Work Item.')
  return found
}

function refuseIfEnded(context: IntakeContext, run: RunRow) {
  if (contributionOfRun(context.db, run.id)) throw new ToolRefused('This Run already finished. Stop now.')
  if (questionOfRun(context.db, run.id)) throw new ToolRefused('This Run already asked its Question. Stop now.')
}

export function readWorkItem(context: IntakeContext, run: RunRow) {
  const { item, project } = workItemOf(context, run)
  const contributions = contributionsOf(context.db, item.id)
  const questions = questionsOf(context.db, item.id)
  return [
    `# ${item.key}: ${item.title}`,
    `Issue ${project.repo}#${item.issueNumber}, state ${item.state}.`,
    `## The issue\n\n${item.body.trim() || '_No body._'}`,
    `## Contributions of earlier Runs\n\n${
      contributions.length === 0
        ? '_None yet._'
        : contributions.map((c) => `### Run ${c.runId} (${c.outcome})\n\n${c.markdown.trim()}`).join('\n\n')
    }`,
    `## Questions\n\n${
      questions.length === 0
        ? '_None yet._'
        : questions
            .map(({ question: q }) =>
              q.answer
                ? `### Asked by Run ${q.runId}\n\n${q.text.trim()}\n\n**Answer from ${q.answeredBy}:**\n\n${q.answer.trim()}`
                : `### Asked by Run ${q.runId}\n\n${q.text.trim()}\n\n_Not answered yet._`,
            )
            .join('\n\n')
    }`,
  ].join('\n\n')
}

export async function ask(context: IntakeContext, refresh: Refresh, run: RunRow, text: string) {
  const { item, project } = workItemOf(context, run)
  refuseIfEnded(context, run)
  const question = createQuestion(context.db, item.id, run.id, text)
  setState(context.db, item.id, 'waiting')
  const issue = { installationId: project.installationId, repo: project.repo, issueNumber: item.issueNumber }
  const commentId = await tryGitHub(context, `post the Question of ${item.key}`, (github) =>
    github.createComment(issue, questionComment(item, question, context.config.publicUrl)),
  )
  if (commentId !== null) setQuestionComment(context.db, question.id, commentId)
  await refresh(item.id)
  return 'Your Question is asked on the issue and in the Sofa Lite Inbox. A new Run reads the answer. Stop now: end your turn without calling any more tools.'
}

export async function finish(
  context: IntakeContext,
  refresh: Refresh,
  run: RunRow,
  summary: string,
  outcome: ContributionOutcome,
) {
  const { item } = workItemOf(context, run)
  refuseIfEnded(context, run)
  createContribution(context.db, run.id, summary, outcome)
  setState(context.db, item.id, outcome === 'done' ? 'done' : 'open')
  await refresh(item.id)
  return 'Your Contribution is stored. Stop now: end your turn without calling any more tools.'
}
