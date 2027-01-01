import {
  capturesShowcaseInstructions,
  filesTarget,
  phaseOfRun,
  type Agent,
  type Part,
  type Phase,
  type PhaseKey,
  type Project,
  type Step,
} from '@loveseat/shared'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { PhaseRunRow } from '../db/schema.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { buildsOn } from './briefSections.ts'
import { expertiseText } from './expertise.ts'
import { finishContractText } from './finishContract.ts'
import { partSections } from './partSections.ts'
import { skillRunNote, skillText } from './skillText.ts'

export const tools = {
  read_work_item:
    "reads this Run's Work Item: its Phase and your role, the issue, the Contributions of earlier Runs by Phase, the Findings, the Questions and their answers, the pull request and the notes Users sent back; call it first",
  read_repository_guide:
    "reads Loveseat's Repository guide: what this repository can declare for Loveseat (labels, `AGENTS.md`, `.loveseat/preview.json`, `captures.json` and `Dockerfile`, CI Previews, Personas, skills, private files, merging), where each goes and how Loveseat reads it",
  ask: "ends this Run with a Question for a User, when the Phase allows one and you can't go on without their answer; a new Run reads the answer, so stop once it's asked",
  finish:
    'ends this Run with your Contribution in Markdown, an outcome and the fields your Phase asks for; call it once, last, and stop',
  attachment_upload_url:
    'gives a signed URL to upload one file of this Run, such as a screenshot, with `curl`, and the URL it is then served at, which you name in finish',
  preview_upload:
    "gives the `loveseat-upload` command that publishes a built static site as the Work Item's Preview, and the Preview's URL",
} as const

type ToolName = keyof typeof tools

type Previews = Pick<Project, 'previews'>

/** A Showcase that opens a Preview with the browser tools, rather than running the repository's capture command. */
export const browserShowcase = (phase: PhaseKey, project: Previews) =>
  phase === 'showcase' && project.previews !== 'captures'

/** The tools a Run may use: attachments need the artifacts Worker, and only a Showcase with a Preview uploads one. */
export function toolsOf(config: Config, phase: PhaseKey, project: Previews): ToolName[] {
  const always: ToolName[] = ['read_work_item', 'read_repository_guide', 'ask', 'finish']
  if (!config.artifacts) return always
  return [
    ...always,
    'attachment_upload_url',
    ...(browserShowcase(phase, project) && config.artifacts.previewHostSuffix ? ['preview_upload' as const] : []),
  ]
}

export const branchOf = (workItemKey: string) => `loveseat/${workItemKey}`

const pushingPhases: PhaseKey[] = ['implement', 'integrate']

const privateFilesText = `This Project's private files are at \`${filesTarget}\` (\`$LOVESEAT_FILES\`), read-only and private to the Project. Never commit them, copy them into the repository's tracked files, upload them as attachments or put them in a Preview: read and run them where they are. The repository's own \`AGENTS.md\` says what is in there.`

// Only when it matters: the guide is long, and most Requests never touch what it covers.
export const repositoryGuideText =
  "When the Request touches how Loveseat builds, previews, captures, runs or reviews this repository, such as its `.loveseat/` files, Personas or skills, read Loveseat's Repository guide with read_repository_guide before you decide how."

export function instructionsFor(phase: Phase, step: Step, project: Previews) {
  if (step === 'lead' && phase.leadInstructions) return phase.leadInstructions
  return phase.key === 'showcase' && project.previews === 'captures' ? capturesShowcaseInstructions : phase.instructions
}

function repositoryText(found: WorkItemWithProject, phase: Phase, part: Part | null) {
  const { item, project } = found
  const branch = part?.branch ?? branchOf(item.key)
  const checkedOut = part
    ? `your Part's branch, ${branch}, checked out: as pushed before, or else new from ${branchOf(item.key)} when that is on GitHub, or else from the main branch`
    : `the Work Item's branch, ${branch}, checked out: as pushed before, or else new from the main branch`
  const work = pushingPhases.includes(phase.key)
    ? `Work on ${branch} only: commit and push it.`
    : `Read it, but change, commit and push nothing: the ${phase.name} only reads the code.`
  const cloned = `Loveseat cloned https://github.com/${project.repo}.git into your working directory, with ${checkedOut}. Git and \`gh\` reach GitHub with the token Sofa gave this Run. ${work}`
  return [cloned, repositoryGuideText, project.privateFiles && privateFilesText].filter(Boolean).join('\n\n')
}

type BriefOf = { found: WorkItemWithProject; phaseRun: PhaseRunRow; agent: Agent; step: Step; part?: Part | null }

export function briefOf(db: Db, config: Config, { found, phaseRun, agent, step, part = null }: BriefOf) {
  const { item, project } = found
  const phase = phaseOfRun(phaseRun)
  const panelNote =
    step !== 'panel' || !phase.lead
      ? ''
      : phase.pattern === 'parts'
        ? " Your Contribution goes to the Integrator, who merges your branch with the other Parts', and to the Builders of the Parts that build on yours."
        : ` Your Contribution goes to the ${phase.lead.name}, who weighs it with the others'.`
  return [
    `You are the ${agent.name} of Work Item ${item.key} of Project ${project.key}: ${item.title}

Loveseat takes a labelled GitHub issue, ${project.repo}#${item.issueNumber}, as a Work Item and moves it through Phases: Triage, Spec, Plan, Implement, Review, Integrate, Showcase and Validate.${skillRunNote(item)} This Run is your part of the ${phase.name} Phase.${panelNote} The next Runs know only what earlier Runs wrote in their Contributions, so write your reasoning into yours, not only your conclusion. Read your Work Item with Sofa's read_work_item tool first.`,
    `## Your role\n\n${agent.instructions}`,
    expertiseText(agent, phase.key),
    skillText(phaseRun.skill),
    `## The ${phase.name}\n\n${instructionsFor(phase, step, project)}`,
    `## How to end this Run\n\n${finishContractText(phase, step, project)}`,
    `## The issue\n\n${item.body.trim() || '_The issue has no body._'}`,
    buildsOn(db, found, phaseRun, step),
    partSections(db, phaseRun, step, part),
    `## Loveseat's tools

Loveseat's tools for this Run are ready to call, with no need to search for them:
${toolsOf(config, phase.key, project)
  .map((name) => `- ${name}: ${tools[name]}`)
  .join(
    '\n',
  )}${browserShowcase(phase.key, project) ? "\n\nThe browser tools (Playwright's, named `browser_…`) open the Preview, click through it and take screenshots." : ''}`,
    `## The repository\n\n${repositoryText(found, phase, part)}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
