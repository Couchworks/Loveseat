import { randomBytes, timingSafeEqual } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { UserRow } from '../db/schema.ts'
import { createSession, deleteSession } from '../sessions.ts'
import { upsertUser } from '../users.ts'
import { cookieOptions, sessionCookie, stateCookie } from './cookies.ts'
import { authorizeUrl, fetchGitHubProfile } from './github.ts'

const devProfile = { id: -1, login: 'dev', name: 'Dev User', avatar_url: null }

const sameString = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

const refuse = (c: Context, problem: string) => c.redirect(`/sign-in?problem=${encodeURIComponent(problem)}`)

export function authRoutes(config: Config, db: Db) {
  const callbackUrl = `${config.publicUrl}/auth/github/callback`
  const cookies = cookieOptions(config)
  const isAllowed = (login: string) =>
    config.allowedLogins.length === 0 || config.allowedLogins.includes(login.toLowerCase())

  const signIn = (c: Context, user: UserRow) => {
    const session = createSession(db, user.id)
    setCookie(c, sessionCookie, session.token, { ...cookies, expires: session.expiresAt })
    return c.redirect('/')
  }

  const app = new Hono()

  app.get('/github', (c) => {
    if (!config.github) return refuse(c, 'GitHub sign-in is not configured.')
    const state = randomBytes(16).toString('base64url')
    setCookie(c, stateCookie, state, { ...cookies, maxAge: 600 })
    return c.redirect(authorizeUrl(config.github.clientId, callbackUrl, state))
  })

  app.get('/github/callback', async (c) => {
    const expected = getCookie(c, stateCookie)
    deleteCookie(c, stateCookie, { path: '/' })
    const { state, code } = c.req.query()
    if (!config.github) return refuse(c, 'GitHub sign-in is not configured.')
    if (!expected || !state || !sameString(state, expected)) return refuse(c, 'Sign-in expired. Try again.')
    if (!code) return refuse(c, 'GitHub did not return a code.')

    let profile
    try {
      profile = await fetchGitHubProfile(config.github, code, callbackUrl)
    } catch (error) {
      console.error('GitHub sign-in failed', error)
      return refuse(c, 'GitHub sign-in failed. Try again.')
    }
    if (!isAllowed(profile.login)) return refuse(c, `@${profile.login} is not allowed to sign in here.`)
    return signIn(c, upsertUser(db, profile))
  })

  if (config.devLogin) {
    app.get('/dev', (c) => signIn(c, upsertUser(db, devProfile)))
  }

  app.post('/logout', (c) => {
    const token = getCookie(c, sessionCookie)
    if (token) deleteSession(db, token)
    deleteCookie(c, sessionCookie, { path: '/' })
    return c.body(null, 204)
  })

  app.all('*', (c) => c.notFound())

  return app
}
