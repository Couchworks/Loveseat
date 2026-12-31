import type { CommitChecks } from './client.ts'

/** A check run as GitHub lists it: `conclusion` is null until `status` is `completed`. */
export type CheckRunFacts = { id: number; name: string; status: string; conclusion: string | null }

/** A commit status as GitHub's combined status lists it: the latest per context. */
export type StatusFacts = { context: string; state: string }

const passingConclusions = ['success', 'neutral', 'skipped']

function latestPerName(runs: CheckRunFacts[]) {
  const latest = new Map<string, CheckRunFacts>()
  for (const run of runs) {
    const known = latest.get(run.name)
    if (!known || run.id > known.id) latest.set(run.name, run)
  }
  return [...latest.values()]
}

/**
 * Combines the commit's check runs and statuses. It reads the statuses themselves, never the combined state, which
 * GitHub reports as `pending` when there are none.
 */
export function combineChecks(runs: CheckRunFacts[], statuses: StatusFacts[]): CommitChecks {
  const pending: string[] = []
  const failed: string[] = []
  for (const run of latestPerName(runs)) {
    if (run.status !== 'completed') pending.push(run.name)
    else if (!passingConclusions.includes(run.conclusion ?? '')) failed.push(run.name)
  }
  for (const status of statuses) {
    if (status.state === 'pending') pending.push(status.context)
    else if (status.state !== 'success') failed.push(status.context)
  }
  const state =
    failed.length > 0
      ? 'failed'
      : pending.length > 0
        ? 'pending'
        : runs.length + statuses.length > 0
          ? 'passed'
          : 'none'
  return { state, pending, failed }
}

/** Reads with an App permission; GitHub answers 403 until the installation accepts one the App gained later. */
export async function needing<T>(permission: string, read: () => Promise<T>) {
  try {
    return await read()
  } catch (error) {
    if ((error as { status?: number }).status !== 403) throw error
    throw new Error(
      `the GitHub App may not read them. Grant it ${permission}: read-only, and accept the new permission on the installation.`,
      { cause: error },
    )
  }
}
