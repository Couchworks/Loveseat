import type { Run } from '@loveseat/shared'

/** The Agent a Run played, with the Part it builds: `Builder · Part 2: Web page`. */
export const runRoleLabel = (run: Pick<Run, 'role' | 'part'>) =>
  run.part ? `${run.role ?? 'Builder'} · Part ${run.part.number}: ${run.part.title}` : run.role
