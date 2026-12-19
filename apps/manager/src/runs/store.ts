import type { CreateRunRequest, Run, RunEvent, TranscriptEntry } from '@sofa-lite/shared'
import { and, asc, desc, eq, gt, max } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { runEvents, runners, runs, type RunRow } from '../db/schema.ts'

const withRunnerName = (db: Db) =>
  db.select({ run: runs, runnerName: runners.name }).from(runs).leftJoin(runners, eq(runners.id, runs.runnerId))

const toRun = ({ run, runnerName }: { run: RunRow; runnerName: string | null }): Run => ({
  id: run.id,
  runnerId: run.runnerId,
  runnerName,
  repo: run.repo,
  branch: run.branch,
  prompt: run.prompt,
  model: run.model,
  status: run.status,
  exitCode: run.exitCode,
  error: run.error,
  costUsd: run.costUsd,
  inputTokens: run.inputTokens,
  outputTokens: run.outputTokens,
  durationMs: run.durationMs,
  createdAt: run.createdAt,
  startedAt: run.startedAt,
  endedAt: run.endedAt,
})

export const listRuns = (db: Db) => withRunnerName(db).orderBy(desc(runs.id)).limit(200).all().map(toRun)

export function findRun(db: Db, id: number): Run | null {
  const row = withRunnerName(db).where(eq(runs.id, id)).get()
  return row ? toRun(row) : null
}

export const findRunRow = (db: Db, id: number) => db.select().from(runs).where(eq(runs.id, id)).get() ?? null

export const createRun = (db: Db, request: CreateRunRequest) => db.insert(runs).values(request).returning().get()

export const updateRun = (db: Db, id: number, fields: Partial<Omit<RunRow, 'id'>>) =>
  db.update(runs).set(fields).where(eq(runs.id, id)).run()

export const runsWithStatus = (db: Db, status: RunRow['status']) =>
  db.select().from(runs).where(eq(runs.status, status)).orderBy(asc(runs.id)).all()

export function nextSeq(db: Db, runId: number) {
  const last = db
    .select({ seq: max(runEvents.seq) })
    .from(runEvents)
    .where(eq(runEvents.runId, runId))
    .get()
  return (last?.seq ?? -1) + 1
}

export function appendEvent(db: Db, runId: number, seq: number, entry: TranscriptEntry): RunEvent {
  const at = new Date().toISOString()
  db.insert(runEvents).values({ runId, seq, at, entry }).run()
  return { seq, at, entry }
}

export const listEvents = (db: Db, runId: number, afterSeq = -1): RunEvent[] =>
  db
    .select({ seq: runEvents.seq, at: runEvents.at, entry: runEvents.entry })
    .from(runEvents)
    .where(and(eq(runEvents.runId, runId), gt(runEvents.seq, afterSeq)))
    .orderBy(asc(runEvents.seq))
    .all()
