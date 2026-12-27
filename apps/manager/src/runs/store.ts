import type { CreateRunRequest, Run, RunEvent, TranscriptEntry } from '@loveseat/shared'
import { and, asc, desc, eq, gt, inArray, lt, max } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { runEvents, runners, runs, workItems, type RunRow } from '../db/schema.ts'

const withRunnerName = (db: Db) =>
  db
    .select({ run: runs, runnerName: runners.name, workItemKey: workItems.key })
    .from(runs)
    .leftJoin(runners, eq(runners.id, runs.runnerId))
    .leftJoin(workItems, eq(workItems.id, runs.workItemId))

type RunJoined = { run: RunRow; runnerName: string | null; workItemKey: string | null }

const toRun = ({ run, runnerName, workItemKey }: RunJoined): Run => ({
  id: run.id,
  runnerId: run.runnerId,
  runnerName,
  workItemKey,
  phaseRunId: run.phaseRunId,
  role: run.role,
  persona: run.persona,
  step: run.step,
  part: run.part ? { number: run.part, title: run.partTitle ?? '' } : null,
  repo: run.repo,
  branch: run.branch,
  prompt: run.prompt,
  vendor: run.vendor,
  model: run.model,
  level: run.level,
  effort: run.effort,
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

const runsPageSize = 50
const activeStatuses: RunRow['status'][] = ['queued', 'running']

// Keyset on the id, which only grows: a Run created between two page reads can't shift the older pages.
export function listRuns(db: Db, before?: number) {
  const rows = withRunnerName(db)
    .where(before ? lt(runs.id, before) : undefined)
    .orderBy(desc(runs.id))
    .limit(runsPageSize + 1)
    .all()
    .map(toRun)
  const page = rows.slice(0, runsPageSize)
  return { runs: page, nextCursor: rows.length > runsPageSize ? page[page.length - 1].id : null }
}

export const activeRuns = (db: Db) =>
  withRunnerName(db).where(inArray(runs.status, activeStatuses)).orderBy(desc(runs.id)).all().map(toRun)

export const runsOfWorkItem = (db: Db, workItemId: number) =>
  withRunnerName(db).where(eq(runs.workItemId, workItemId)).orderBy(desc(runs.id)).all().map(toRun)

export function findRun(db: Db, id: number): Run | null {
  const row = withRunnerName(db).where(eq(runs.id, id)).get()
  return row ? toRun(row) : null
}

export const findRunRow = (db: Db, id: number) => db.select().from(runs).where(eq(runs.id, id)).get() ?? null

type FlowRun = Pick<RunRow, 'vendor'> &
  Partial<
    Pick<RunRow, 'workItemId' | 'phaseRunId' | 'role' | 'persona' | 'step' | 'level' | 'effort' | 'part' | 'partTitle'>
  >

export const createRun = (db: Db, request: CreateRunRequest & FlowRun) =>
  db.insert(runs).values(request).returning().get()

export const runsOfPhaseRun = (db: Db, phaseRunId: number) =>
  db.select().from(runs).where(eq(runs.phaseRunId, phaseRunId)).orderBy(asc(runs.id)).all()

export const activeRunsOfWorkItem = (db: Db, workItemId: number) =>
  db
    .select()
    .from(runs)
    .where(and(eq(runs.workItemId, workItemId), inArray(runs.status, activeStatuses)))
    .all()

export const findRunningRunByToken = (db: Db, mcpTokenHash: string) =>
  db
    .select()
    .from(runs)
    .where(and(eq(runs.mcpTokenHash, mcpTokenHash), eq(runs.status, 'running')))
    .get() ?? null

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
