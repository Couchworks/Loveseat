import type { Agent, Step } from '@sofa-lite/shared'
import type { PhaseRunRow } from '../db/schema.ts'
import { branchOf, briefOf } from '../intake/brief.ts'
import { findRunner } from '../runners/store.ts'
import { createRun } from '../runs/store.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { FlowRefused, type FlowContext } from './context.ts'

/** Queues the Run of one Agent of a Phase Run, on the Project's default Runner and the model of the Agent's Level. */
export function queueRun(
  context: FlowContext,
  found: WorkItemWithProject,
  phaseRun: PhaseRunRow,
  agent: Agent,
  step: Step,
) {
  const { item, project } = found
  const runnerId = project.defaultRunnerId
  if (!runnerId || !findRunner(context.db, runnerId)) {
    throw new FlowRefused(`Project ${project.key} has no default Runner. Choose one on the Project, then Retry.`)
  }
  const run = createRun(context.db, {
    runnerId,
    repo: project.repo,
    branch: branchOf(item.key),
    prompt: briefOf(context.db, context.config, { found, phaseRun, agent, step }),
    model: context.config.models[agent.level],
    workItemId: item.id,
    phaseRunId: phaseRun.id,
    role: agent.name,
    step,
  })
  context.kick()
  return run
}
