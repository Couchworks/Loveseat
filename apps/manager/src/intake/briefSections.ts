import { phaseOf, type Finding, type Step } from '@loveseat/shared'
import type { Db } from '../db/index.ts'
import type { PhaseRunRow } from '../db/schema.ts'
import { findingsOf, toFinding } from '../flow/findings.ts'
import { phaseRunsOf } from '../flow/phaseRuns.ts'
import { runsOfPhaseRun } from '../runs/store.ts'
import { contributionsOf, settledContributionsOf } from '../workItems/contributions.ts'
import { questionsOf } from '../workItems/questions.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'

export const findingText = (finding: Finding) => {
  const place = finding.file ? ` in \`${finding.file}${finding.line ? `:${finding.line}` : ''}\`` : ''
  const decision = finding.decision ? `${finding.decision}: ${finding.reason}` : 'undecided'
  return `### Finding ${finding.id} (loop ${finding.loop}, ${finding.severity}): ${finding.title}

Raised by the ${finding.raisedBy}${place}. **Decision:** ${decision}

${finding.body.trim()}`
}

const section = (title: string, parts: string[]) => (parts.length > 0 ? [`## ${title}\n\n${parts.join('\n\n')}`] : [])

/** The latest lead Contribution of each Phase before this one: the spec and the plan, mostly. */
function earlierPhases(db: Db, found: WorkItemWithProject, phaseRun: PhaseRunRow) {
  const phaseOfRun = new Map(phaseRunsOf(db, found.item.id).map((one) => [one.id, one.phase]))
  const latest = new Map<string, string>()
  for (const { contribution, run } of contributionsOf(db, found.item.id)) {
    const phase = run.phaseRunId ? phaseOfRun.get(run.phaseRunId) : undefined
    if (!phase || phase === phaseRun.phase || run.step !== 'lead') continue
    latest.set(phase, `### ${phaseOf(phase).name}, by the ${run.role}\n\n${contribution.markdown.trim()}`)
  }
  return [...latest.values()]
}

function questionsAndAnswers(db: Db, found: WorkItemWithProject, phaseRun: PhaseRunRow) {
  const runIds = runsOfPhaseRun(db, phaseRun.id).map((run) => run.id)
  return questionsOf(db, found.item.id)
    .map(({ question }) => question)
    .filter((question) => question.runId !== null && runIds.includes(question.runId) && question.answer)
    .map(
      (question) =>
        `### Question\n\n${question.text.trim()}\n\n**Answer from ${question.answeredBy}:**\n\n${question.answer!.trim()}`,
    )
}

/** What the Run builds on, beyond the issue: earlier Phases, the Panel, Findings, notes and answers. */
export function buildsOn(db: Db, found: WorkItemWithProject, phaseRun: PhaseRunRow, step: Step) {
  const findings = findingsOf(db, found.item.id).map(toFinding)
  // A split Implement's Integrator reads the Parts in their own section instead.
  const panel = step === 'lead' && !phaseRun.parts ? settledContributionsOf(db, phaseRun.id, 'panel') : []
  const toTriage =
    phaseRun.phase === 'review' && step === 'lead' ? findings.filter((f) => f.phaseRunId === phaseRun.id) : []
  const toFix =
    phaseRun.phase === 'implement' ? findings.filter((f) => f.decision === 'fix' && f.loop === phaseRun.loop - 1) : []
  return [
    ...section(
      'Why this attempt runs',
      phaseRun.note ? [`${phaseRun.note.trim()}${phaseRun.noteBy ? `\n\n— ${phaseRun.noteBy}` : ''}`] : [],
    ),
    ...section('Findings to fix', toFix.map(findingText)),
    ...section('Earlier Phases', earlierPhases(db, found, phaseRun)),
    ...section(
      phaseRun.phase === 'review' ? "The Reviewers' Contributions" : "The Panel's Contributions",
      panel.map(({ contribution, run }) => `### ${run.role}\n\n${contribution.markdown.trim()}`),
    ),
    ...section('Findings to triage', toTriage.map(findingText)),
    ...section('Questions answered in this Phase', questionsAndAnswers(db, found, phaseRun)),
  ].join('\n\n')
}
