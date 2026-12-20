import { afterEach, expect, it, vi } from 'vitest'
import { cookieFrom, testApp } from './testApp.ts'

const fakeGitHub = (login: string) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input)
    if (url === 'https://github.com/login/oauth/access_token') return Response.json({ access_token: 'gho_test' })
    if (url === 'https://api.github.com/user') return Response.json({ id: 7, login, name: null, avatar_url: null })
    throw new Error(`unexpected fetch ${url}`)
  })

const startSignIn = async (app: ReturnType<typeof testApp>['app']) => {
  const start = await app.request('/auth/github')
  const state = new URL(start.headers.get('location')!).searchParams.get('state')!
  return { state, cookie: cookieFrom(start, 'loveseat_oauth_state')! }
}

afterEach(() => vi.restoreAllMocks())

it('rejects a callback whose state does not match the cookie', async () => {
  const github = fakeGitHub('octo')
  const { app } = testApp()

  const response = await app.request('/auth/github/callback?code=abc&state=forged', {
    headers: { cookie: 'loveseat_oauth_state=expected' },
  })

  expect(response.headers.get('location')).toMatch(/^\/sign-in\?problem=/)
  expect(cookieFrom(response, 'loveseat_session')).toBeUndefined()
  expect(github).not.toHaveBeenCalled()
})

it('signs in when the state matches', async () => {
  fakeGitHub('octo')
  const { app } = testApp()
  const { state, cookie } = await startSignIn(app)

  const response = await app.request(`/auth/github/callback?code=abc&state=${state}`, { headers: { cookie } })

  expect(response.headers.get('location')).toBe('/')
  expect(cookieFrom(response, 'loveseat_session')).toBeTruthy()
})

it('refuses logins outside the allowlist', async () => {
  fakeGitHub('mallory')
  const { app } = testApp({ ALLOWED_GITHUB_LOGINS: 'octo' })
  const { state, cookie } = await startSignIn(app)

  const response = await app.request(`/auth/github/callback?code=abc&state=${state}`, { headers: { cookie } })

  expect(response.headers.get('location')).toMatch(/^\/sign-in\?problem=/)
  expect(cookieFrom(response, 'loveseat_session')).toBeUndefined()
})

it('has no dev login unless DEV_LOGIN is on', async () => {
  const { app } = testApp({ DEV_LOGIN: '' })
  expect((await app.request('/auth/dev')).status).toBe(404)
})
