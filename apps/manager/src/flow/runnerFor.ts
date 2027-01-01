import { runnerChoiceOf, type PhaseKey } from '@loveseat/shared'
import type { Db } from '../db/index.ts'
import type { ProjectRow, RunnerRow } from '../db/schema.ts'
import { siteDefaultRunnerId } from '../runners/siteDefault.ts'
import { findRunner } from '../runners/store.ts'

/** The Runner a Phase's Runs spend: the one the Project pins to that Phase, or else its own default, or else the site default. */
export function runnerFor(db: Db, project: ProjectRow, phase: PhaseKey): RunnerRow | null {
  const choice = runnerChoiceOf(project, phase, siteDefaultRunnerId(db))
  return choice ? findRunner(db, choice.runnerId) : null
}
