import type { Contribution } from '@sofa-lite/shared'
import { and, asc, eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { contributions, runs, type ContributionRow, type RunRow } from '../db/schema.ts'

export type ContributionOfRun = { contribution: ContributionRow; run: RunRow }

export const toContribution = ({ contribution, run }: ContributionOfRun): Contribution => ({
  id: contribution.id,
  runId: contribution.runId,
  phaseRunId: run.phaseRunId,
  role: run.role,
  markdown: contribution.markdown,
  outcome: contribution.outcome,
  fields: contribution.fields,
  createdAt: contribution.createdAt,
})

const withRun = (db: Db) =>
  db
    .select({ contribution: contributions, run: runs })
    .from(contributions)
    .innerJoin(runs, eq(runs.id, contributions.runId))

export const contributionsOf = (db: Db, workItemId: number) =>
  withRun(db).where(eq(runs.workItemId, workItemId)).orderBy(asc(contributions.id)).all()

/** The Contributions of a Phase Run's Runs that ended well, in one step of its Pattern. */
export const settledContributionsOf = (db: Db, phaseRunId: number, step: RunRow['step']) =>
  withRun(db)
    .where(and(eq(runs.phaseRunId, phaseRunId), eq(runs.step, step!), eq(runs.status, 'succeeded')))
    .orderBy(asc(contributions.id))
    .all()

export const contributionOfRun = (db: Db, runId: number) =>
  db.select().from(contributions).where(eq(contributions.runId, runId)).get() ?? null

export const createContribution = (
  db: Db,
  runId: number,
  markdown: string,
  outcome: string,
  fields: Record<string, unknown> = {},
) => db.insert(contributions).values({ runId, markdown, outcome, fields }).returning().get()
