import { phaseOf } from '@sofa-lite/shared'
import type { RunRow } from '../db/schema.ts'
import { FlowRefused, type FlowContext } from '../flow/context.ts'
import { finish as finishPhaseRun } from '../flow/finish.ts'
import { asked } from '../flow/lifecycle.ts'
import { findPhaseRun } from '../flow/phaseRuns.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import { createQuestion, questionOfRun, setQuestionComment } from '../workItems/questions.ts'
import { findWorkItem } from '../workItems/store.ts'
import { questionComment } from './comments.ts'
import { tryGitHub } from './context.ts'
import { previewText } from './previewText.ts'
import { readWorkItem as describe } from './readWorkItem.ts'

const stop = 'Stop now: end your turn without calling any more tools.'

export function flowOf(context: FlowContext, run: RunRow) {
  const found = run.workItemId ? findWorkItem(context.db, run.workItemId) : null
  const phaseRun = run.phaseRunId ? findPhaseRun(context.db, run.phaseRunId) : null
  if (!found || !phaseRun) throw new FlowRefused('This Run has no Work Item.')
  const phase = phaseOf(phaseRun.phase)
  const agent = [phase.lead, ...phase.panel].find((one) => one?.name === run.role)
  if (!agent) throw new FlowRefused(`The ${phase.name} has no ${run.role}.`)
  return { found, phaseRun, phase, agent }
}

function refuseIfEnded(context: FlowContext, run: RunRow) {
  if (contributionOfRun(context.db, run.id)) throw new FlowRefused(`This Run already finished. ${stop}`)
  if (questionOfRun(context.db, run.id)) throw new FlowRefused(`This Run already asked its Question. ${stop}`)
}

export async function readWorkItem(context: FlowContext, run: RunRow) {
  const { found, phaseRun, agent } = flowOf(context, run)
  return describe(context.db, found, phaseRun, run, agent, await previewText(context, found, phaseRun.phase))
}

export async function ask(context: FlowContext, run: RunRow, text: string) {
  const { found, phaseRun, phase } = flowOf(context, run)
  refuseIfEnded(context, run)
  if (!phase.mayAsk || run.step !== 'lead') {
    throw new FlowRefused(`This Run of the ${phase.name} can't ask a Question. Finish \`blocked\` and say why instead.`)
  }
  const { item, project } = found
  const question = createQuestion(context.db, item.id, run.id, text)
  asked(context, found, phaseRun.id, run)
  const issue = { installationId: project.installationId, repo: project.repo, issueNumber: item.issueNumber }
  const commentId = await tryGitHub(context, `post the Question of ${item.key}`, (github) =>
    github.createComment(issue, questionComment(item, question, context.config.publicUrl)),
  )
  if (commentId !== null) setQuestionComment(context.db, question.id, commentId)
  await context.refresh(item.id)
  return `Your Question is asked on the issue and in the Sofa Lite Inbox. A new Run reads the answer. ${stop}`
}

export async function finish(
  context: FlowContext,
  run: RunRow,
  summary: string,
  outcome: string,
  fields: unknown,
  attachments: string[] = [],
) {
  const { found, phaseRun } = flowOf(context, run)
  refuseIfEnded(context, run)
  await finishPhaseRun(context, found, phaseRun, run, summary, outcome, fields, attachments)
  await context.refresh(found.item.id)
  return `Your Contribution is stored. ${stop}`
}
