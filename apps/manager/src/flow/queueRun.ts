import { partBranchOf, type Agent, type Part, type Step } from '@loveseat/shared'
import type { PhaseRunRow } from '../db/schema.ts'
import { branchOf, briefOf } from '../intake/brief.ts'
import { createRun } from '../runs/store.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { FlowRefused, type FlowContext } from './context.ts'
import { runnerFor } from './runnerFor.ts'

/** Queues the Run of one Agent of a Phase Run, or of the Builder of one Part, on the Phase's Runner and its vendor's model for the Agent's Level. */
export function queueRun(
  context: FlowContext,
  found: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  agent: Agent,
  step: Step,
  part: Part | null = null,
) {
  const { item, project } = found
  const runner = runnerFor(context.db, project, phaseRun.phase)
  if (!runner) {
    throw new FlowRefused(`Project ${project.key} has no default Runner. Choose one on the Project, then Retry.`)
  }
  const run = createRun(context.db, {
    runnerId: runner.id,
    vendor: runner.vendor,
    repo: project.repo,
    branch: part ? partBranchOf(item.key, part.number) : branchOf(item.key),
    prompt: briefOf(context.db, context.config, { found, phaseRun, agent, step, part }),
    model: context.config.models[runner.vendor][agent.level],
    level: agent.level,
    effort: context.config.efforts[runner.vendor][agent.level],
    workItemId: item.id,
    phaseRunId: phaseRun.id,
    role: agent.name,
    step,
    part: part?.number ?? null,
    partTitle: part?.title ?? null,
  })
  context.kick()
  return run
}
