import type { PartRun } from '@loveseat/shared'
import type { Db } from '../db/index.ts'
import { contributionOfRun } from '../workItems/contributions.ts'
import { runsOfPhaseRun } from './store.ts'

/** The Runs of a split Implement attempt, with the outcome each finished with. */
export const partRunsOf = (db: Db, phaseRunId: number): PartRun[] =>
  runsOfPhaseRun(db, phaseRunId).map((run) => ({
    id: run.id,
    part: run.part,
    step: run.step,
    status: run.status,
    outcome: contributionOfRun(db, run.id)?.outcome ?? null,
  }))
