import { partBranchOf, partsText, type Part, type Step } from '@loveseat/shared'
import type { Db } from '../db/index.ts'
import type { PhaseRunRow } from '../db/schema.ts'
import { runsOfPhaseRun } from '../runs/store.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'

const indented = (text: string) => text.trim().replace(/\n/g, '\n   ')

/** The latest `implemented` Contribution of each Part in the attempt; blocked ones from before a Retry don't count. */
function builtParts(db: Db, phaseRunId: number) {
  const built = new Map<number, string>()
  for (const run of runsOfPhaseRun(db, phaseRunId)) {
    const contribution = run.part !== null && run.step === 'panel' ? contributionOfRun(db, run.id) : null
    if (run.status === 'succeeded' && contribution?.outcome === 'implemented') {
      built.set(run.part!, contribution.markdown.trim())
    }
  }
  return built
}

function yourPart(key: string, part: Part, parts: Part[]) {
  const dependencies = parts.filter((one) => part.dependsOn.includes(one.number))
  const buildsOn =
    dependencies.length > 0
      ? dependencies.map((one) => {
          const branch = partBranchOf(key, one.number)
          return `- Builds on Part ${one.number} (${one.title}), branch \`${branch}\`: merge it first with \`git merge origin/${branch}\`.`
        })
      : ['It builds on no other Part.']
  return `## Your Part

**Part ${part.number} of ${parts.length}: ${part.title}.** Your branch is \`${partBranchOf(key, part.number)}\`.

${part.scope.trim()}

${buildsOn.join('\n')}`
}

function everyPart(parts: Part[], yours: Part) {
  const items = parts.map((part) => {
    const after = part.dependsOn.length > 0 ? ` · after ${partsText(part.dependsOn)}` : ''
    return `${part.number}. **${part.title}**${part.number === yours.number ? ' (yours)' : ''}${after}: ${indented(part.scope)}`
  })
  return `## Every Part\n\n${items.join('\n')}`
}

const section = (title: string, parts: string[]) => (parts.length > 0 ? [`## ${title}\n\n${parts.join('\n\n')}`] : [])

/** What a split Implement adds to a Run's brief: a Part Builder's own Part, or the Parts the Integrator merges. */
export function partSections(
  db: Db,
  { item }: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  step: Step,
  part: Part | null,
) {
  const parts = phaseRun.parts
  if (!parts) return ''
  const built = builtParts(db, phaseRun.id)
  if (step === 'lead') {
    const merged = parts.map(
      (one) =>
        `### Part ${one.number}: ${one.title} · branch \`${partBranchOf(item.key, one.number)}\`\n\n${built.get(one.number) ?? '_No Contribution._'}`,
    )
    return section('The Parts to merge', merged).join('')
  }
  if (!part) return ''
  const dependencies = parts.filter((one) => part.dependsOn.includes(one.number) && built.has(one.number))
  return [
    yourPart(item.key, part, parts),
    everyPart(parts, part),
    ...section(
      'What the Parts yours builds on did',
      dependencies.map((one) => `### Part ${one.number}: ${one.title}\n\n${built.get(one.number)}`),
    ),
  ].join('\n\n')
}
