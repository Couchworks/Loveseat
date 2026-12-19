import type { PhaseKey } from '@sofa-lite/shared'
import type { Db } from '../db/index.ts'
import type { ProjectRow, RunnerRow } from '../db/schema.ts'
import { findRunner } from '../runners/store.ts'

/** The Runner a Phase's Runs spend: the one the Project pins to that Phase, or else its default. */
export function runnerFor(db: Db, project: ProjectRow, phase: PhaseKey): RunnerRow | null {
  const pinned = (project.phaseRunners as Partial<Record<PhaseKey, number>>)[phase]
  const runnerId = pinned ?? project.defaultRunnerId
  return runnerId ? findRunner(db, runnerId) : null
}
