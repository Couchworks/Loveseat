import { phaseOf, phaseOfRun, type Agent } from '@loveseat/shared'
import type { Db } from '../db/index.ts'
import type { PhaseRunRow, RunRow } from '../db/schema.ts'
import { findingsOf, toFinding } from '../flow/findings.ts'
import { phaseRunsOf } from '../flow/phaseRuns.ts'
import { contributionsOf } from '../workItems/contributions.ts'
import { questionsOf } from '../workItems/questions.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { instructionsFor } from './brief.ts'
import { findingText } from './briefSections.ts'
import { expertiseText } from './expertise.ts'
import { finishContractText } from './finishContract.ts'
import { partSections } from './partSections.ts'
import { skillText } from './skillText.ts'

const none = '_None yet._'
const listOr = (parts: string[]) => (parts.length > 0 ? parts.join('\n\n') : none)

function contributionsByPhase(db: Db, found: WorkItemWithProject, phaseRuns: PhaseRunRow[]) {
  const contributions = contributionsOf(db, found.item.id)
  return phaseRuns
    .map((phaseRun) => {
      const own = contributions.filter(({ run }) => run.phaseRunId === phaseRun.id)
      if (own.length === 0) return null
      const heading = `### ${phaseOf(phaseRun.phase).name}, attempt ${phaseRun.attempt}${phaseRun.phase === 'review' || phaseRun.phase === 'implement' ? `, loop ${phaseRun.loop}` : ''}`
      const parts = own.map(
        ({ contribution, run }) =>
          `#### Run ${run.id}, the ${run.role}${run.part !== null ? ` of Part ${run.part}` : ''} (${contribution.outcome})\n\n${contribution.markdown.trim()}`,
      )
      return [heading, ...parts].join('\n\n')
    })
    .filter((part) => part !== null)
}

const notesOf = (phaseRuns: PhaseRunRow[]) =>
  phaseRuns
    .filter((phaseRun) => phaseRun.note && phaseRun.noteBy)
    .map((phaseRun) => `- To the ${phaseOf(phaseRun.phase).name}, from ${phaseRun.noteBy}: ${phaseRun.note!.trim()}`)

/** The Work Item as the agent of one Run sees it: its own place in the Flow first, then everything before. */
export function readWorkItem(
  db: Db,
  found: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  run: RunRow,
  agent: Agent,
  preview: string,
) {
  const { item, project } = found
  const phase = phaseOfRun(phaseRun)
  const step = run.step ?? 'lead'
  const part = phaseRun.parts?.find((one) => one.number === run.part) ?? null
  const phaseRuns = phaseRunsOf(db, item.id)
  const questions = questionsOf(db, item.id).map(({ question: q }) =>
    q.answer
      ? `### Asked by Run ${q.runId}\n\n${q.text.trim()}\n\n**Answer from ${q.answeredBy}:**\n\n${q.answer.trim()}`
      : `### Asked by Run ${q.runId}\n\n${q.text.trim()}\n\n_Not answered${q.closedAt ? ': closed with its issue' : ' yet'}._`,
  )
  const track = item.kind === 'skill' ? 'skill run' : (item.track ?? 'not picked yet')
  const pullRequest = item.prNumber ? `#${item.prNumber}: ${item.prUrl}${item.prMerged ? ' (merged)' : ''}` : none
  return [
    `# ${item.key}: ${item.title}`,
    `Issue ${project.repo}#${item.issueNumber}.

**Phase:** ${phase.key} · **Step:** ${step} · **Role:** ${agent.name}${phaseRun.skill ? ` · **Skill:** ${phaseRun.skill.name}` : ''}${agent.persona ? ` · **Persona:** ${agent.persona.name}` : ''}${part ? ` · **Part:** ${part.number} of ${phaseRun.parts!.length}` : ''} · **Review loop:** ${phaseRun.loop} · **Track:** ${track}`,
    `## Your role, the ${agent.name}\n\n${agent.instructions}`,
    expertiseText(agent, phase.key),
    skillText(phaseRun.skill),
    `## The ${phase.name}\n\n${instructionsFor(phase, step, project)}`,
    `## How to end this Run\n\n${finishContractText(phase, step, project)}`,
    partSections(db, phaseRun, step, part),
    `## The issue\n\n${item.body.trim() || '_No body._'}`,
    `## The pull request\n\n${pullRequest}`,
    `## The Preview\n\n${preview}`,
    `## Notes Users sent back\n\n${listOr(notesOf(phaseRuns))}`,
    `## Contributions by Phase\n\n${listOr(contributionsByPhase(db, found, phaseRuns))}`,
    `## Findings\n\n${listOr(findingsOf(db, item.id).map(toFinding).map(findingText))}`,
    `## Questions\n\n${listOr(questions)}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
