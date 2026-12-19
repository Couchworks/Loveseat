import type { Contribution, ContributionOutcome } from '@sofa-lite/shared'
import { asc, eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { contributions, runs, type ContributionRow } from '../db/schema.ts'

export const toContribution = (row: ContributionRow): Contribution => ({
  id: row.id,
  runId: row.runId,
  markdown: row.markdown,
  outcome: row.outcome,
  createdAt: row.createdAt,
})

export const contributionsOf = (db: Db, workItemId: number) =>
  db
    .select({ contribution: contributions })
    .from(contributions)
    .innerJoin(runs, eq(runs.id, contributions.runId))
    .where(eq(runs.workItemId, workItemId))
    .orderBy(asc(contributions.id))
    .all()
    .map((row) => row.contribution)

export const contributionOfRun = (db: Db, runId: number) =>
  db.select().from(contributions).where(eq(contributions.runId, runId)).get() ?? null

export const createContribution = (db: Db, runId: number, markdown: string, outcome: ContributionOutcome) =>
  db.insert(contributions).values({ runId, markdown, outcome }).returning().get()
