import { partsText, type PartStatus, type SplitProgress } from '@loveseat/shared'
import { branchOf } from './brief.ts'

const marks: Record<PartStatus, string> = {
  waiting: '⏳ waiting',
  not_started: '◻️ not started',
  queued: '🕓 queued',
  running: '▶️ running',
  done: '✅ done',
  blocked: '⛔ blocked',
  failed: '❌ failed',
  stopped: '⏹️ stopped',
  asked: '❓ waiting for an answer',
}

const cell = (text: string) => text.replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')

/** The Parts of a split Implement and where each stands, then the Integrator. */
export function partsTable(key: string, progress: SplitProgress) {
  const rows = progress.parts.map(({ part, status, waitingFor }) => {
    const mark = status === 'waiting' ? `${marks.waiting} for ${partsText(waitingFor)}` : marks[status]
    return `| ${part.number}. ${cell(part.title)} | \`${part.branch}\` | ${mark} |`
  })
  const { integrator } = progress
  const integratorMark = integrator.runId === null ? '◻️ waits for every Part' : marks[integrator.status]
  return `#### Implement in ${progress.parts.length} Parts

| Part | Branch | Status |
| --- | --- | --- |
${rows.join('\n')}
| Integrator | \`${branchOf(key)}\` | ${integratorMark} |`
}
