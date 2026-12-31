import type { CommitChecks } from './client.ts'

/** A check run as GitHub lists it: `conclusion` is null until `status` is `completed`. */
export type CheckRunFacts = { id: number; suiteId: number; name: string; status: string; conclusion: string | null }

/** A commit status as GitHub's combined status lists it: the latest per context. */
export type StatusFacts = { context: string; state: string }

const passingConclusions = ['success', 'neutral', 'skipped']

// A re-run adds a run to its own suite, while two workflows or Apps can each have a check of the same name.
function latestPerSuiteAndName(runs: CheckRunFacts[]) {
  const latest = new Map<string, CheckRunFacts>()
  for (const run of runs) {
    const key = `${run.suiteId}:${run.name}`
    const known = latest.get(key)
    if (!known || run.id > known.id) latest.set(key, run)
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
  for (const run of latestPerSuiteAndName(runs)) {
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

// GitHub answers 403 on a rate limit too, and then the permission is fine.
function forbidden(error: unknown) {
  const { status, message, response } = error as {
    status?: number
    message?: string
    response?: { headers?: Record<string, string | number | undefined> }
  }
  if (status !== 403) return false
  return String(response?.headers?.['x-ratelimit-remaining']) !== '0' && !/rate limit/i.test(message ?? '')
}

/** Reads with an App permission; GitHub answers 403 until the installation accepts one the App gained later. */
export async function needing<T>(permission: string, read: () => Promise<T>) {
  try {
    return await read()
  } catch (error) {
    if (!forbidden(error)) throw error
    throw new Error(
      `the GitHub App may not read them. Grant it ${permission}: read-only, and accept the new permission on the installation.`,
      { cause: error },
    )
  }
}
