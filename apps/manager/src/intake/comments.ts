import type { ContributionRow, QuestionRow, RunRow, WorkItemRow } from '../db/schema.ts'

const trimmed = (text: string) => text.trim()

const quoted = (text: string) =>
  trimmed(text)
    .split('\n')
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n')

export const workItemUrl = (publicUrl: string, key: string) => `${publicUrl}/work-items/${key}`

export const questionComment = (
  item: WorkItemRow,
  question: QuestionRow,
  publicUrl: string,
) => `### Question · ${item.key}

${trimmed(question.text)}

Reply on this issue to answer it, or answer it in the Sofa Lite Inbox. The first reply from someone with access to the repository answers it.

[See ${item.key} in Sofa Lite](${workItemUrl(publicUrl, item.key)})`

export const answeredInInboxComment = (item: WorkItemRow, question: QuestionRow, answer: string, by: string) =>
  `### Answer · ${item.key}

${quoted(question.text)}

**Answered by ${by} in Sofa Lite:**

${trimmed(answer)}`

const stateLines: Record<WorkItemRow['state'], string> = {
  open: 'Open: no Run is working on it.',
  running: 'Running.',
  waiting: 'Waiting on an answer to its Question.',
  done: 'Done.',
  closed: 'Closed with its issue.',
}

export type ReportFacts = {
  item: WorkItemRow
  run: RunRow | null
  contribution: ContributionRow | null
  publicUrl: string
}

function lastRunLine({ run, publicUrl }: ReportFacts) {
  if (!run) return ''
  const link = `[Run ${run.id}](${publicUrl}/runs/${run.id})`
  if (run.status === 'queued' || run.status === 'running') return `${link} is ${run.status}.`
  if (run.status === 'failed') return `${link} failed${run.error ? `: ${trimmed(run.error)}` : '.'}`
  return `${link} ${run.status}.`
}

export function reportComment(facts: ReportFacts) {
  const { item, contribution, publicUrl } = facts
  const latest = contribution
    ? `#### Latest Contribution (${contribution.outcome})\n\n${trimmed(contribution.markdown)}`
    : '_No Contribution yet._'
  return `### Sofa Lite · ${item.key}

**State:** ${stateLines[item.state]}
${lastRunLine(facts)}

${latest}

[See ${item.key} in Sofa Lite](${workItemUrl(publicUrl, item.key)})`
}
