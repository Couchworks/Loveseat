import { defaultFlow, reviewLoopCap, type Finding, type PhaseRunStatus } from '@sofa-lite/shared'
import type { PhaseRunRow, WorkItemRow } from '../db/schema.ts'
import type { ContributionOfRun } from '../workItems/contributions.ts'
import { inboxUrl, workItemUrl } from './comments.ts'

export type ReportFacts = {
  item: WorkItemRow
  phaseRuns: PhaseRunRow[]
  latest: ContributionOfRun | null
  findings: Finding[]
  publicUrl: string
}

const marks: Record<PhaseRunStatus | 'ahead', string> = {
  running: '▶️ running',
  waiting_question: '❓ waiting on a Question',
  waiting_gate: '✋ waiting for approval',
  waiting_validation: '✋ waiting for validation',
  failed: '❌ failed',
  done: '✅ done',
  skipped: '⏭️ skipped',
  sent_back: '↩️ sent back',
  stopped: '⏹️ stopped',
  ahead: '◻️ not reached',
}

function timeline({ item, phaseRuns }: ReportFacts) {
  return defaultFlow
    .map((phase) => {
      const runs = phaseRuns.filter((phaseRun) => phaseRun.phase === phase.key)
      const last = runs.at(-1)
      const status = last ? marks[last.status] : marks.ahead
      const why = last?.status === 'skipped' && last.skippedReason ? `: ${last.skippedReason}` : ''
      const attempts = runs.filter((phaseRun) => phaseRun.status !== 'skipped').length
      const more = attempts > 1 ? ` (${attempts} attempts)` : ''
      const here = phase.key === item.phase && item.status !== 'done' ? ' ⬅️' : ''
      return `| ${phase.name} | ${status}${why}${more}${here} |`
    })
    .join('\n')
}

function standing({ item, findings, publicUrl }: ReportFacts) {
  if (item.status === 'done') return `**Done.**${item.prMerged ? ` Pull request #${item.prNumber} is merged.` : ''}`
  if (item.status === 'running') return '**Running.**'
  const open = findings.filter((finding) => finding.decision === 'fix' && finding.loop >= reviewLoopCap)
  const flagged =
    open.length > 0
      ? `\n\n⚠️ ${open.length} Finding${open.length > 1 ? 's' : ''} marked fix after the last Review loop.`
      : ''
  const where = item.status === 'closed' ? '' : ` [Open the Inbox](${inboxUrl(publicUrl)}).`
  return `**Waiting:** ${item.waitReason ?? 'for a User.'}${where}${flagged}`
}

export function reportComment(facts: ReportFacts) {
  const { item, latest, publicUrl } = facts
  const contribution = latest
    ? `#### Latest Contribution: the ${latest.run.role} (${latest.contribution.outcome})\n\n${latest.contribution.markdown.trim()}`
    : '_No Contribution yet._'
  const pullRequest = item.prNumber ? `\n\n**Pull request:** [#${item.prNumber}](${item.prUrl})` : ''
  return `### Sofa Lite · ${item.key}

${standing(facts)}${pullRequest}

| Phase | Status |
| --- | --- |
${timeline(facts)}

${contribution}

[See ${item.key} in Sofa Lite](${workItemUrl(publicUrl, item.key)})`
}
