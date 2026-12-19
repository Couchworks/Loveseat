import { and, eq, inArray } from 'drizzle-orm'
import { runs } from '../db/schema.ts'
import { findRunner } from '../runners/store.ts'
import { createRun } from '../runs/store.ts'
import { setState, type WorkItemWithProject } from '../workItems/store.ts'
import { branchOf, briefOf } from './brief.ts'
import type { IntakeContext } from './context.ts'
import type { Refresh } from './report.ts'

export class RunRefused extends Error {}

export const defaultModel = 'sonnet'

export const hasActiveRun = (context: IntakeContext, workItemId: number) =>
  context.db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.workItemId, workItemId), inArray(runs.status, ['queued', 'running'])))
    .get() !== undefined

export function startWorkItemRun(
  context: IntakeContext,
  refresh: Refresh,
  { item, project }: WorkItemWithProject,
  choice: { runnerId?: number | null; model?: string },
) {
  const runnerId = choice.runnerId ?? project.defaultRunnerId
  if (!runnerId) throw new RunRefused(`Pick a Runner: Project ${project.key} has no default Runner.`)
  if (!findRunner(context.db, runnerId)) throw new RunRefused('No such Runner.')
  if (item.state === 'closed') throw new RunRefused(`${item.key} is closed.`)
  if (hasActiveRun(context, item.id)) throw new RunRefused(`${item.key} already has a Run in progress.`)

  const run = createRun(context.db, {
    runnerId,
    repo: project.repo,
    branch: branchOf(item.key),
    prompt: briefOf(item, project),
    model: choice.model ?? defaultModel,
    workItemId: item.id,
  })
  setState(context.db, item.id, 'running')
  context.kick()
  void refresh(item.id)
  return run
}
