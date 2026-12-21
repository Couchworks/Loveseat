import {
  blocked,
  checkFinish,
  contractOf,
  phaseOfRun,
  type RaisedFinding,
  type TriageDecision,
  type ValidationGuide,
} from '@loveseat/shared'
import { recordAttachments } from '../artifacts/attachments.ts'
import { confirmAttachments } from '../artifacts/confirm.ts'
import type { PhaseRunRow, RunRow } from '../db/schema.ts'
import { tryGitHub } from '../intake/context.ts'
import { createContribution } from '../workItems/contributions.ts'
import { updateWorkItem, type WorkItemWithProject } from '../workItems/store.ts'
import { FlowRefused, type FlowContext } from './context.ts'
import { decideFindings, findingsOfPhaseRun, raiseFindings } from './findings.ts'

function refuseUntriaged(context: FlowContext, phaseRun: PhaseRunRow, decisions: TriageDecision[]) {
  const raised = findingsOfPhaseRun(context.db, phaseRun.id).map((finding) => finding.id)
  const decided = decisions.map((decision) => decision.finding)
  const unknown = decided.filter((id) => !raised.includes(id))
  const missing = raised.filter((id) => !decided.includes(id))
  if (unknown.length > 0) throw new FlowRefused(`No Finding of this Review has the number ${unknown.join(', ')}.`)
  if (missing.length > 0) throw new FlowRefused(`Decide every Finding: ${missing.join(', ')} have no decision.`)
}

async function storePullRequest(context: FlowContext, { item, project }: WorkItemWithProject, number: number) {
  const ref = { installationId: project.installationId, repo: project.repo }
  const facts = await tryGitHub(context, `read ${project.repo}#${number}`, (github) => github.pullRequest(ref, number))
  const url = facts?.url ?? `https://github.com/${project.repo}/pull/${number}`
  updateWorkItem(context.db, item.id, { prNumber: number, prUrl: url, prMerged: facts?.merged ?? false })
}

/** Checks the agent's `finish` against its Phase's contract, then stores its Contribution and what its fields carry. */
export async function finish(
  context: FlowContext,
  found: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  run: RunRow,
  summary: string,
  outcome: string,
  rawFields: unknown,
  attachmentUrls: string[] = [],
) {
  const phase = phaseOfRun(phaseRun)
  const contract = run.step ? contractOf(phase, run.step) : null
  if (!contract) throw new FlowRefused(`The ${phase.name} has no finish for this Run.`)
  const checked = checkFinish(contract, outcome, rawFields)
  if (!checked.ok) throw new FlowRefused(checked.problem)
  const fields = checked.fields
  const isLead = run.step === 'lead'
  if (outcome !== blocked && phase.key === 'review' && isLead) {
    refuseUntriaged(context, phaseRun, fields.decisions as TriageDecision[])
  }

  const screenshots =
    phase.key === 'showcase' && outcome !== blocked
      ? (fields as ValidationGuide).checks.flatMap((check) => (check.screenshot ? [check.screenshot] : []))
      : []
  const files = await confirmAttachments(context, run, [...screenshots, ...attachmentUrls])

  createContribution(context.db, run.id, summary, outcome, fields)
  recordAttachments(context.db, run.id, files)
  if (outcome === blocked) return
  const at = { workItemId: found.item.id, phaseRunId: phaseRun.id, runId: run.id, loop: phaseRun.loop }
  if (phase.key === 'triage') updateWorkItem(context.db, found.item.id, { track: fields.track as 'small' | 'full' })
  if (phase.key === 'implement' && isLead) await storePullRequest(context, found, fields.pullRequest as number)
  if (phase.key === 'review' && !isLead) raiseFindings(context.db, at, fields.findings as RaisedFinding[])
  if (phase.key === 'review' && isLead) decideFindings(context.db, phaseRun.id, fields.decisions as TriageDecision[])
}
