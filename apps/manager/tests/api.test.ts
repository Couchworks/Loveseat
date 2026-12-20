import { expect, it } from 'vitest'
import { cookieFrom, testApp } from './testApp.ts'

it('answers /api/me with 401 when signed out and 200 after dev login', async () => {
  const { app } = testApp()
  expect((await app.request('/api/me')).status).toBe(401)

  const login = await app.request('/auth/dev')
  expect(login.status).toBe(302)
  const session = cookieFrom(login, 'loveseat_session')!

  const me = await app.request('/api/me', { headers: { cookie: session } })
  expect(me.status).toBe(200)
  expect(await me.json()).toMatchObject({ user: { login: 'dev' } })

  await app.request('/auth/logout', { method: 'POST', headers: { cookie: session } })
  expect((await app.request('/api/me', { headers: { cookie: session } })).status).toBe(401)
})
