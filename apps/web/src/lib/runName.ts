import type { Run } from '@loveseat/shared'

/** The Agent a Run played, with the Part it builds: `Builder · Part 2: Web page`. */
export const runRoleLabel = (run: Pick<Run, 'role' | 'part'>) =>
  run.part ? `${run.role ?? 'Builder'} · Part ${run.part.number}: ${run.part.title}` : run.role

/** The Agent a Run played and where: `Robust Planner on LOVE-16`, `Builder on LOVE-11 · Part 2`. */
export const runWorkItemLabel = (run: Pick<Run, 'role' | 'part' | 'workItemKey'>) => {
  const agent = run.role ?? (run.part ? 'Builder' : null)
  const part = run.part ? ` · Part ${run.part.number}` : ''
  return `${agent ? `${agent} ` : ''}on ${run.workItemKey}${part}`
}
