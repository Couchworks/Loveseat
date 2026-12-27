import { isRunActive, type Run } from '@loveseat/shared'
import { found, SampleProblem } from '../problem'
import { now } from '../time'
import type { SampleHandlers, SampleStore } from '../types'

const pageSize = 50

const newestFirst = (runs: Run[]) => [...runs].sort((a, b) => b.id - a.id)

export const runOf = (store: SampleStore, id: string) => found(store.runs.find((run) => run.id === Number(id)))

const runResponse = (store: SampleStore, run: Run) => ({
  run,
  attachments: store.workItems.flatMap((sample) => sample.attachments).filter((one) => one.runId === run.id),
})

export function cancelRun(run: Run) {
  if (!isRunActive(run.status)) return
  run.status = 'cancelled'
  run.endedAt = now()
}

export const runHandlers: Pick<
  SampleHandlers,
  'GET /api/runs' | 'GET /api/runs/active' | 'POST /api/runs' | 'GET /api/runs/:id' | 'POST /api/runs/:id/cancel'
> = {
  // Keyset on the id, as the manager pages.
  'GET /api/runs': (store, { query }) => {
    const older = newestFirst(store.runs).filter((run) => !query?.before || run.id < query.before)
    const page = older.slice(0, pageSize)
    return { runs: page, nextCursor: older.length > pageSize ? page[page.length - 1].id : null }
  },
  'GET /api/runs/active': (store) => ({ runs: newestFirst(store.runs.filter((run) => isRunActive(run.status))) }),
  'POST /api/runs': (store, { body }) => {
    const runner = store.runners.find((one) => one.id === body.runnerId)
    if (!runner) throw new SampleProblem(400, 'No such Runner.')
    const run: Run = {
      id: store.nextRunId++,
      runnerId: runner.id,
      runnerName: runner.name,
      workItemKey: null,
      phaseRunId: null,
      role: null,
      persona: null,
      step: null,
      part: null,
      repo: body.repo,
      branch: body.branch,
      prompt: body.prompt,
      vendor: runner.vendor,
      model: body.model,
      level: null,
      effort: null,
      status: 'queued',
      exitCode: null,
      error: null,
      costUsd: null,
      inputTokens: null,
      outputTokens: null,
      durationMs: null,
      createdAt: now(),
      startedAt: null,
      endedAt: null,
    }
    store.runs.push(run)
    store.events.set(run.id, [])
    return { run, attachments: [] }
  },
  'GET /api/runs/:id': (store, { params }) => runResponse(store, runOf(store, params.id)),
  'POST /api/runs/:id/cancel': (store, { params }) => {
    const run = runOf(store, params.id)
    cancelRun(run)
    return runResponse(store, run)
  },
}
