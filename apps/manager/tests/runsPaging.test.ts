import type { ActiveRunsResponse, RunsResponse } from '@loveseat/shared'
import { eq } from 'drizzle-orm'
import { expect, it } from 'vitest'
import { runs } from '../src/db/schema.ts'
import { signIn, testApp } from './testApp.ts'

type Db = ReturnType<typeof testApp>['db']

const seedRuns = (db: Db, count: number) =>
  db
    .insert(runs)
    .values(
      Array.from({ length: count }, () => ({
        repo: 'o/r',
        branch: 'b',
        prompt: 'p',
        model: 'm',
        status: 'succeeded' as const,
      })),
    )
    .run()

const range = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => from - i)

async function setUp(count: number) {
  const { app, db } = testApp()
  const { send } = await signIn(app)
  seedRuns(db, count)
  const page = async (before?: number) => {
    const response = await send('GET', before === undefined ? '/api/runs' : `/api/runs?before=${before}`)
    const { runs, nextCursor } = (await response.json()) as RunsResponse
    return { ids: runs.map((run) => run.id), nextCursor }
  }
  return { db, send, page }
}

it('pages every Run once, newest first, 50 at a time', async () => {
  const { page } = await setUp(120)

  const first = await page()
  const second = await page(first.nextCursor!)
  const third = await page(second.nextCursor!)

  expect(first.ids).toEqual(range(120, 71))
  expect(second.ids).toEqual(range(70, 21))
  expect(third).toEqual({ ids: range(20, 1), nextCursor: null })
})

it('has no next page when exactly one page of Runs exists', async () => {
  const { page } = await setUp(50)

  const first = await page()

  expect(first.ids).toHaveLength(50)
  expect(first.nextCursor).toBeNull()
})

it('keeps the older pages put when a Run is created between reads', async () => {
  const { db, page } = await setUp(120)
  const first = await page()
  const before = await page(first.nextCursor!)

  seedRuns(db, 1)

  expect(await page(first.nextCursor!)).toEqual(before)
})

it.each(['abc', '0', '-3'])('rejects before=%s', async (before) => {
  const { send } = await setUp(1)

  const response = await send('GET', `/api/runs?before=${before}`)

  expect(response.status).toBe(400)
  expect(((await response.json()) as { error: unknown }).error).toEqual(expect.any(String))
})

it('lists every queued or running Run, however old, and no finished one', async () => {
  const { db, send } = await setUp(120)
  db.update(runs).set({ status: 'running' }).where(eq(runs.id, 3)).run()
  db.update(runs).set({ status: 'queued' }).where(eq(runs.id, 118)).run()

  const response = await send('GET', '/api/runs/active')

  expect(((await response.json()) as ActiveRunsResponse).runs.map((run) => run.id)).toEqual([118, 3])
})
