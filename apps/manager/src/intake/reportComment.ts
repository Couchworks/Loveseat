import {
  captureCount,
  defaultFlow,
  reviewLoopCap,
  type CheckResult,
  type Finding,
  type PhaseRunStatus,
  type SplitProgress,
  type ValidationGuide,
} from '@loveseat/shared'
import { artifactUrlPattern, isPrivateAttachmentUrl } from '../artifacts/uploads.ts'
import type { PhaseRunRow, WorkItemRow } from '../db/schema.ts'
import type { ContributionOfRun } from '../workItems/contributions.ts'
import { inboxUrl, workItemUrl } from './comments.ts'
import { partsTable } from './reportParts.ts'

export type ReportFacts = {
  item: WorkItemRow
  phaseRuns: PhaseRunRow[]
  latest: ContributionOfRun | null
  findings: Finding[]
  /** The latest Validation guide a Showcaser finished with. */
  guide: ValidationGuide | null
  /** The Parts of the latest Implement attempt, when it is split. */
  split: SplitProgress | null
  publicUrl: string
  /** The Project keeps its attachments private, so GitHub must not see their URLs. */
  privateAttachments: boolean
  artifactsUrl: string | null
}

const results: Record<CheckResult, string> = { pass: '✅ pass', fail: '❌ fail', not_checked: '◻️ not checked' }

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

// A skill's name is free text from its SKILL.md, and a bare | would end the cell.
const tableCell = (text: string) => oneLine(text).replaceAll('|', '\\|')

/**
 * Each check with its result, its screenshot inline and its video linked, as far as GitHub may see them: a private
 * Project shows none, and a private file never shows, since GitHub can't open it. The rest are counted instead.
 */
function guideText(guide: ValidationGuide, { item, publicUrl, privateAttachments }: ReportFacts) {
  const shown = (url: string | null) => (url && !privateAttachments && !isPrivateAttachmentUrl(url) ? url : null)
  const hidden = (url: string | null) => (url && !shown(url) ? url : null)
  const checks = guide.checks.map((check, at) => {
    const title = `Check ${at + 1}: ${oneLine(check.title)}`
    const note = check.note ? ` ${oneLine(check.note)}` : ''
    const screenshot = shown(check.screenshot) ? `\n\n![${title}](${check.screenshot})` : ''
    const video = shown(check.video) ? `\n\n[▶️ Video: ${title}](${check.video})` : ''
    return `**${at + 1}. ${oneLine(check.title)}**: ${results[check.result]}.${note}\n\n_Expected:_ ${oneLine(check.expected)}${screenshot}${video}`
  })
  const unshown = captureCount({
    checks: guide.checks.map((check) => ({
      ...check,
      screenshot: hidden(check.screenshot),
      video: hidden(check.video),
    })),
  })
  const counted = unshown ? `\n\n🔒 ${unshown}, only [in Loveseat](${workItemUrl(publicUrl, item.key)}).` : ''
  const captured = captureCount(guide) ? 'Checked in captures.' : 'Checked without a Preview.'
  const preview = guide.preview ? `Checked in the [Preview](${guide.preview}).` : captured
  return `#### Validation guide\n\n${preview}\n\n${checks.join('\n\n')}${counted}`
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
      const skill = last?.skill ? ` · skill ${tableCell(last.skill.name)}` : ''
      const persona = last?.persona ? ` · ${last.persona.name}` : ''
      return `| ${phase.name}${skill}${persona} | ${status}${why}${more}${here} |`
    })
    .join('\n')
}

/** What there is to say about the Personas of each Phase's latest attempt, each line once. */
function personaNotes({ phaseRuns }: ReportFacts) {
  const phasesOf = new Map<string, string[]>()
  for (const phase of defaultFlow) {
    const note = phaseRuns.findLast((phaseRun) => phaseRun.phase === phase.key)?.personaNote
    for (const line of note?.split('\n') ?? []) phasesOf.set(line, [...(phasesOf.get(line) ?? []), phase.name])
  }
  if (phasesOf.size === 0) return ''
  return `\n\n**Personas**\n\n${[...phasesOf].map(([line, phases]) => `- ${phases.join(', ')}: ${line}`).join('\n')}`
}

function standing({ item, findings, publicUrl }: ReportFacts) {
  if (item.status === 'done') return `**Done.**${item.prMerged ? ` Pull request #${item.prNumber} is merged.` : ''}`
  if (item.status === 'running') return '**Running.**'
  const open = findings.filter((finding) => finding.decision === 'fix' && finding.loop >= reviewLoopCap)
  const flagged =
    open.length > 0
      ? `\n\n⚠️ ${open.length} Finding${open.length > 1 ? 's' : ''} marked fix after the last Review loop.`
      : ''
  // Nothing waits on a User in Loveseat.
  const where =
    item.status === 'closed' || item.status === 'waiting_blocker' ? '' : ` [Open the Inbox](${inboxUrl(publicUrl)}).`
  return `**Waiting:** ${item.waitReason ?? 'for a User.'}${where}${flagged}`
}

export function reportComment(facts: ReportFacts) {
  const { item, latest, guide, split, publicUrl, privateAttachments, artifactsUrl } = facts
  const contribution = latest
    ? `#### Latest Contribution: the ${latest.run.role}${latest.run.part !== null ? ` of Part ${latest.run.part}` : ''} (${latest.contribution.outcome})\n\n${latest.contribution.markdown.trim()}`
    : '_No Contribution yet._'
  const pullRequest = item.prNumber ? `\n\n**Pull request:** [#${item.prNumber}](${item.prUrl})` : ''
  const preview = item.previewUrl ? `\n\n**Preview:** ${item.previewUrl}` : ''
  const validation = guide ? `\n\n${guideText(guide, facts)}` : ''
  const parts = split ? `\n\n${partsTable(item.key, split)}` : ''
  const body = `### Loveseat · ${item.key}

${standing(facts)}${pullRequest}${preview}

| Phase | Status |
| --- | --- |
${timeline(facts)}${personaNotes(facts)}${parts}

${contribution}${validation}

[See ${item.key} in Loveseat](${workItemUrl(publicUrl, item.key)})`
  // An Agent may have written a URL into its Contribution, which is pasted as it is.
  const hiddenUrls = artifactsUrl && artifactUrlPattern(artifactsUrl, privateAttachments ? '' : 'private/')
  return hiddenUrls ? body.replace(hiddenUrls, '(an attachment, in Loveseat)') : body
}
