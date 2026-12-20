import { expect, it } from 'vitest'
import { previewAccessState } from './previewAccess.ts'

const access = { clientId: 'id.access', clientSecret: 'secret' }
const url = 'https://loveseat-web-1--web-preview.example.com/'
const jwtExpiringAt = (exp: number) => `e30.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.sig`

it('trades the service token for an Access cookie scoped to the one preview host', async () => {
  const jwt = jwtExpiringAt(1_900_000_000)
  const requests: { url: string; headers: Record<string, string> }[] = []
  const fetchFn = (async (input: string, init: RequestInit) => {
    requests.push({ url: input, headers: init.headers as Record<string, string> })
    const headers = new Headers()
    headers.append('set-cookie', 'CF_AppSession=other; Path=/')
    headers.append('set-cookie', `CF_Authorization=${jwt}; Path=/; Secure; HttpOnly`)
    return new Response(null, { status: 404, headers })
  }) as typeof fetch

  const state = await previewAccessState(access, url, fetchFn)

  expect(requests).toEqual([
    { url, headers: { 'cf-access-client-id': 'id.access', 'cf-access-client-secret': 'secret' } },
  ])
  expect(state?.cookies).toEqual([
    {
      name: 'CF_Authorization',
      value: jwt,
      domain: 'loveseat-web-1--web-preview.example.com',
      path: '/',
      expires: 1_900_000_000,
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ])
  expect(JSON.stringify(state)).not.toContain('secret')
})

it('gives no state when Access refuses the token', async () => {
  const fetchFn = (async () => new Response(null, { status: 403 })) as unknown as typeof fetch
  expect(await previewAccessState(access, url, fetchFn)).toBeNull()
})
