import {
  runnerIdsInUse,
  type CreateRunnerRequest,
  type Runner,
  type SignInState,
  type UpdateRunnerRequest,
  type Vendor,
} from '@loveseat/shared'
import { and, eq, inArray } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { projects, runners, runs, type RunnerRow } from '../db/schema.ts'
import { open, seal } from '../secretBox.ts'
import { siteDefaultRunnerId } from './siteDefault.ts'
import { newVolumeName, signInCommandOf } from './volume.ts'

export const toRunner = (row: RunnerRow, workerImages: Record<Vendor, string>): Runner => ({
  id: row.id,
  name: row.name,
  vendor: row.vendor,
  authKind: row.authKind,
  concurrency: row.concurrency,
  signInCommand: row.volumeName ? signInCommandOf(row.vendor, row.volumeName, workerImages[row.vendor]) : null,
  signIn:
    row.signInState && row.signInCheckedAt
      ? { state: row.signInState, expiresAt: row.signInExpiresAt, checkedAt: row.signInCheckedAt }
      : null,
  createdAt: row.createdAt,
})

export const listRunners = (db: Db) => db.select().from(runners).orderBy(runners.name).all()

export const findRunner = (db: Db, id: number) => db.select().from(runners).where(eq(runners.id, id)).get() ?? null

export function createRunner(db: Db, request: CreateRunnerRequest, secretKey: string): RunnerRow {
  const apiKey = request.authKind === 'api_key' ? seal(request.apiKey, secretKey) : null
  const vendor = request.vendor ?? 'claude'
  return db
    .insert(runners)
    .values({
      name: request.name,
      vendor,
      authKind: request.authKind,
      apiKey,
      volumeName: request.authKind === 'subscription' ? newVolumeName(vendor) : null,
      concurrency: request.concurrency,
    })
    .returning()
    .get()
}

export function updateRunner(db: Db, id: number, request: UpdateRunnerRequest, secretKey: string): RunnerRow | null {
  const runner = findRunner(db, id)
  if (!runner) return null
  const apiKey = request.apiKey && runner.authKind === 'api_key' ? seal(request.apiKey, secretKey) : runner.apiKey
  return db
    .update(runners)
    .set({ name: request.name ?? runner.name, concurrency: request.concurrency ?? runner.concurrency, apiKey })
    .where(eq(runners.id, id))
    .returning()
    .get()
}

export const hasActiveRuns = (db: Db, runnerId: number) =>
  db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.runnerId, runnerId), inArray(runs.status, ['queued', 'running'])))
    .get() !== undefined

export const deleteRunner = (db: Db, id: number) => db.delete(runners).where(eq(runners.id, id)).run().changes > 0

export const apiKeyOf = (runner: RunnerRow, secretKey: string) =>
  runner.apiKey ? open(runner.apiKey, secretKey) : null

export const updateSignIn = (db: Db, id: number, state: SignInState, expiresAt: string | null) =>
  db
    .update(runners)
    .set({ signInState: state, signInExpiresAt: expiresAt, signInCheckedAt: new Date().toISOString() })
    .where(eq(runners.id, id))
    .returning()
    .get() ?? null

/** Signed-out subscription Runners that a Project runs on, by its own default, the site default or a pin: they block its work. */
export function runnersToSignIn(db: Db) {
  const used = runnerIdsInUse(db.select().from(projects).all(), siteDefaultRunnerId(db))
  return listRunners(db).filter((runner) => runner.signInState === 'signed_out' && used.has(runner.id))
}
