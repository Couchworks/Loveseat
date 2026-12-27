import type { PhaseKey, PhaseRun } from '@loveseat/shared'
import { and, asc, desc, eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { phaseRuns, type PhaseRunRow } from '../db/schema.ts'

export const toPhaseRun = (row: PhaseRunRow): PhaseRun => ({
  id: row.id,
  phase: row.phase,
  attempt: row.attempt,
  status: row.status,
  step: row.step,
  loop: row.loop,
  note: row.note,
  noteBy: row.noteBy,
  skippedReason: row.skippedReason,
  decidedBy: row.decidedBy,
  parts: row.parts,
  persona: row.persona?.name ?? null,
  personaNote: row.personaNote,
  startedAt: row.startedAt,
  completedAt: row.completedAt,
  endedAt: row.endedAt,
})

export const phaseRunsOf = (db: Db, workItemId: number) =>
  db.select().from(phaseRuns).where(eq(phaseRuns.workItemId, workItemId)).orderBy(asc(phaseRuns.id)).all()

export const findPhaseRun = (db: Db, id: number) =>
  db.select().from(phaseRuns).where(eq(phaseRuns.id, id)).get() ?? null

export const latestPhaseRun = (db: Db, workItemId: number, phase: PhaseKey) =>
  db
    .select()
    .from(phaseRuns)
    .where(and(eq(phaseRuns.workItemId, workItemId), eq(phaseRuns.phase, phase)))
    .orderBy(desc(phaseRuns.id))
    .get() ?? null

type NewPhaseRun = Pick<PhaseRunRow, 'workItemId' | 'phase'> &
  Partial<
    Pick<
      PhaseRunRow,
      'status' | 'step' | 'loop' | 'note' | 'noteBy' | 'skippedReason' | 'endedAt' | 'parts' | 'persona' | 'personaNote'
    >
  >

export function createPhaseRun(db: Db, fields: NewPhaseRun) {
  const attempt = (latestPhaseRun(db, fields.workItemId, fields.phase)?.attempt ?? 0) + 1
  return db
    .insert(phaseRuns)
    .values({ ...fields, attempt })
    .returning()
    .get()
}

export const updatePhaseRun = (db: Db, id: number, fields: Partial<Omit<PhaseRunRow, 'id' | 'workItemId'>>) =>
  db.update(phaseRuns).set(fields).where(eq(phaseRuns.id, id)).returning().get()!

export const endPhaseRun = (db: Db, id: number, status: PhaseRunRow['status'], decidedBy: string | null = null) =>
  updatePhaseRun(db, id, { status, decidedBy, endedAt: new Date().toISOString() })
