import type { Run } from '@loveseat/shared'

export type RunGroup = { workItemKey: string | null; runs: Run[] }

// Groups keep the order the runs arrive in, so the item with the newest run comes first. Runs started by hand,
// outside any Work Item, go last.
export function groupRunsByWorkItem(runs: Run[]): RunGroup[] {
  const groups = new Map<string | null, Run[]>()
  for (const run of runs) {
    const group = groups.get(run.workItemKey)
    if (group) group.push(run)
    else groups.set(run.workItemKey, [run])
  }
  const loose = groups.get(null)
  groups.delete(null)
  const grouped = [...groups].map(([workItemKey, runs]) => ({ workItemKey, runs }))
  return loose ? [...grouped, { workItemKey: null, runs: loose }] : grouped
}
