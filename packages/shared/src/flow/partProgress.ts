import type { RunStatus } from '../run.ts'
import { blocked } from './finish.ts'
import type { Part } from './parts.ts'
import type { Step } from './types.ts'

export const partStatuses = [
  'waiting',
  'not_started',
  'queued',
  'running',
  'done',
  'blocked',
  'failed',
  'stopped',
  'asked',
] as const
export type PartStatus = (typeof partStatuses)[number]

/** A Run of a split Implement, with the outcome it finished with, if any. */
export type PartRun = { id: number; part: number | null; step: Step | null; status: RunStatus; outcome: string | null }

export type PartProgress = {
  part: Part
  status: PartStatus
  /** The Parts it waits for that aren't done yet. */
  waitingFor: number[]
  /** Its Runs, oldest first. */
  runIds: number[]
}

export type SplitProgress = {
  parts: PartProgress[]
  integrator: { status: PartStatus; runId: number | null }
}

const ranStatus = (run: PartRun): PartStatus => {
  if (run.status === 'queued' || run.status === 'running') return run.status
  if (run.status === 'failed') return 'failed'
  if (run.status === 'cancelled') return 'stopped'
  // A Run that ends with a Question ends well but leaves no Contribution; one that ends neither way fails.
  if (!run.outcome) return 'asked'
  return run.outcome === blocked ? 'blocked' : 'done'
}

/** Where each Part of a split Implement stands, from the latest of its Runs, and where its Integrator stands. */
export function partProgressOf(parts: Part[], runs: PartRun[]): SplitProgress {
  const latest = new Map<number, PartRun>()
  for (const run of runs) if (run.step === 'panel' && run.part !== null) latest.set(run.part, run)
  const done = (number: number) => {
    const run = latest.get(number)
    return run !== undefined && ranStatus(run) === 'done'
  }
  const progress = parts.map((part): PartProgress => {
    const run = latest.get(part.number)
    const waitingFor = part.dependsOn.filter((number) => !done(number))
    const status = run ? ranStatus(run) : waitingFor.length > 0 ? 'waiting' : 'not_started'
    const runIds = runs.filter((one) => one.step === 'panel' && one.part === part.number).map((one) => one.id)
    return { part, status, waitingFor: status === 'waiting' ? waitingFor : [], runIds }
  })
  const lead = runs.filter((run) => run.step === 'lead').at(-1)
  return { parts: progress, integrator: { status: lead ? ranStatus(lead) : 'waiting', runId: lead?.id ?? null } }
}

const restartable: PartStatus[] = ['not_started', 'blocked', 'failed', 'stopped']

/** The Parts that may start now: not done, with no Run under way, and every Part they build on done. */
export function readyParts({ parts }: SplitProgress) {
  const done = new Set(parts.filter(({ status }) => status === 'done').map(({ part }) => part.number))
  return parts
    .filter(({ part, status }) => restartable.includes(status) && part.dependsOn.every((number) => done.has(number)))
    .map(({ part }) => part)
}
