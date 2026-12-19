import { phaseOf, type Agent, type Phase, type PhaseKey, type Step } from '@sofa-lite/shared'
import type { Db } from '../db/index.ts'
import type { PhaseRunRow } from '../db/schema.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { buildsOn } from './briefSections.ts'
import { finishContractText } from './finishContract.ts'

export const tools = {
  read_work_item:
    "reads this Run's Work Item: its Phase and your role, the issue, the Contributions of earlier Runs by Phase, the Findings, the Questions and their answers, the pull request and the notes Users sent back; call it first",
  ask: "ends this Run with a Question for a User, when the Phase allows one and you can't go on without their answer; a new Run reads the answer, so stop once it's asked",
  finish:
    'ends this Run with your Contribution in Markdown, an outcome and the fields your Phase asks for; call it once, last, and stop',
} as const

export const branchOf = (workItemKey: string) => `sofa/${workItemKey}`

const pushingPhases: PhaseKey[] = ['implement', 'integrate']

export const instructionsFor = (phase: Phase, step: Step) =>
  step === 'lead' && phase.leadInstructions ? phase.leadInstructions : phase.instructions

function repositoryText(found: WorkItemWithProject, phase: Phase) {
  const { item, project } = found
  const branch = branchOf(item.key)
  const work = pushingPhases.includes(phase.key)
    ? `Work on ${branch} only: commit and push it.`
    : `Read it, but change, commit and push nothing: the ${phase.name} only reads the code.`
  return `Sofa cloned https://github.com/${project.repo}.git into your working directory, with the Work Item's branch, ${branch}, checked out: as pushed before, or else new from the main branch. Git and \`gh\` reach GitHub with the token Sofa gave this Run. ${work}`
}

type BriefOf = { found: WorkItemWithProject; phaseRun: PhaseRunRow; agent: Agent; step: Step }

export function briefOf(db: Db, { found, phaseRun, agent, step }: BriefOf) {
  const { item, project } = found
  const phase = phaseOf(phaseRun.phase)
  const panelNote =
    step === 'panel' && phase.lead
      ? ` Your Contribution goes to the ${phase.lead.name}, who weighs it with the others'.`
      : ''
  return [
    `You are the ${agent.name} of Work Item ${item.key} of Project ${project.key}: ${item.title}

Sofa Lite takes a labelled GitHub issue, ${project.repo}#${item.issueNumber}, as a Work Item and moves it through Phases: Triage, Spec, Plan, Implement, Review, Integrate, Showcase and Validate. This Run is your part of the ${phase.name} Phase.${panelNote} The next Runs know only what earlier Runs wrote in their Contributions, so write your reasoning into yours, not only your conclusion. Read your Work Item with Sofa's read_work_item tool first.`,
    `## Your role\n\n${agent.instructions}`,
    `## The ${phase.name}\n\n${instructionsFor(phase, step)}`,
    `## How to end this Run\n\n${finishContractText(phase, step)}`,
    `## The issue\n\n${item.body.trim() || '_The issue has no body._'}`,
    buildsOn(db, found, phaseRun, step),
    `## Sofa's tools

Sofa's tools for this Run are ready to call, with no need to search for them:
${Object.entries(tools)
  .map(([name, purpose]) => `- ${name}: ${purpose}`)
  .join('\n')}`,
    `## The repository\n\n${repositoryText(found, phase)}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
