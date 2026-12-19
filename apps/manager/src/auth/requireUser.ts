import { getCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import type { Db } from '../db/index.ts'
import type { UserRow } from '../db/schema.ts'
import { findSessionUser } from '../sessions.ts'
import { sessionCookie } from './cookies.ts'

export type AuthEnv = { Variables: { user: UserRow } }

export function requireUser(db: Db) {
  return createMiddleware<AuthEnv>(async (c, next) => {
    const token = getCookie(c, sessionCookie)
    const user = token ? findSessionUser(db, token) : null
    if (!user) return c.json({ error: 'unauthorized' }, 401)
    c.set('user', user)
    await next()
  })
}
