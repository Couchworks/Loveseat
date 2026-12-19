import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { sessions, users, type UserRow } from './db/schema.ts'

const lifetimeMs = 30 * 24 * 60 * 60 * 1000

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export function createSession(db: Db, userId: number): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + lifetimeMs)
  db.insert(sessions)
    .values({ id: hash(token), userId, expiresAt: expiresAt.toISOString() })
    .run()
  return { token, expiresAt }
}

export function findSessionUser(db: Db, token: string): UserRow | null {
  const row = db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, hash(token)), gt(sessions.expiresAt, new Date().toISOString())))
    .get()
  return row?.user ?? null
}

export function deleteSession(db: Db, token: string) {
  db.delete(sessions)
    .where(eq(sessions.id, hash(token)))
    .run()
}
