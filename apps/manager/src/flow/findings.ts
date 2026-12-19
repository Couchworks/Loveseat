import type { Finding, RaisedFinding, TriageDecision } from '@sofa-lite/shared'
import { and, asc, eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { findings, runs, type FindingRow } from '../db/schema.ts'

type FindingWithRole = { finding: FindingRow; role: string | null }

export const toFinding = ({ finding, role }: FindingWithRole): Finding => ({
  id: finding.id,
  phaseRunId: finding.phaseRunId,
  runId: finding.runId,
  raisedBy: role ?? 'A Reviewer',
  loop: finding.loop,
  title: finding.title,
  body: finding.body,
  severity: finding.severity,
  file: finding.file,
  line: finding.line,
  decision: finding.decision,
  reason: finding.reason,
})

const withRole = (db: Db) =>
  db.select({ finding: findings, role: runs.role }).from(findings).innerJoin(runs, eq(runs.id, findings.runId))

export const findingsOf = (db: Db, workItemId: number) =>
  withRole(db).where(eq(findings.workItemId, workItemId)).orderBy(asc(findings.id)).all()

export const findingsOfPhaseRun = (db: Db, phaseRunId: number) =>
  db.select().from(findings).where(eq(findings.phaseRunId, phaseRunId)).orderBy(asc(findings.id)).all()

export function raiseFindings(
  db: Db,
  at: { workItemId: number; phaseRunId: number; runId: number; loop: number },
  raised: RaisedFinding[],
) {
  if (raised.length === 0) return
  db.insert(findings)
    .values(raised.map((finding) => ({ ...at, ...finding, file: finding.file ?? null, line: finding.line ?? null })))
    .run()
}

export function decideFindings(db: Db, phaseRunId: number, decisions: TriageDecision[]) {
  for (const { finding, decision, reason } of decisions) {
    db.update(findings)
      .set({ decision, reason })
      .where(and(eq(findings.id, finding), eq(findings.phaseRunId, phaseRunId)))
      .run()
  }
}
