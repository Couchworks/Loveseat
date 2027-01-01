import { eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { settings } from '../db/schema.ts'

const row = 1

export const siteDefaultRunnerId = (db: Db): number | null =>
  db.select().from(settings).where(eq(settings.id, row)).get()?.defaultRunnerId ?? null

export function setSiteDefaultRunner(db: Db, defaultRunnerId: number | null) {
  db.insert(settings)
    .values({ id: row, defaultRunnerId })
    .onConflictDoUpdate({ target: settings.id, set: { defaultRunnerId } })
    .run()
}
