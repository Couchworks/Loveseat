import { expect, it } from 'vitest'
import { bytes, put, readTokenFor, request, store, tokenFor } from './helpers.ts'

const key = 'private/runs/12/shot.png'
const url = `https://artifacts.test/${key}`
const withBearer = (token: string, headers: Record<string, string> = {}) =>
  request(url, { headers: { authorization: `Bearer ${token}`, ...headers } })

it('serves a private file only with a read token for exactly that key', async () => {
  await store(key, 'private-bytes')

  const served = await withBearer(await readTokenFor(key))
  expect(served.status).toBe(200)
  expect(await bytes(served)).toBe('private-bytes')
  expect(served.headers.get('cache-control')).toBe('private, no-store')
  expect(served.headers.get('x-content-type-options')).toBe('nosniff')
  expect(served.headers.get('content-security-policy')).toContain('sandbox')

  const ranged = await withBearer(await readTokenFor(key), { range: 'bytes=0-6' })
  expect(ranged.status).toBe(206)
  expect(ranged.headers.get('content-range')).toBe('bytes 0-6/13')
  expect(await bytes(ranged)).toBe('private')
})

it('refuses a private file without a token, or with an expired, misdirected, forged or upload token', async () => {
  await store(key, 'private-bytes')
  const expired = await readTokenFor(key, { expiresAt: Math.floor(Date.now() / 1000) - 1 })
  const otherKey = await readTokenFor('private/runs/12/other.png')
  const forged = await readTokenFor(key, { secret: 'not-the-secret' })
  const upload = await tokenFor({ key })

  expect((await request(url)).status).toBe(401)
  expect((await request(`${url}?token=${await readTokenFor(key)}`)).status).toBe(401)
  for (const token of [expired, otherKey, forged, upload]) {
    const refused = await withBearer(token)
    expect(refused.status).toBe(403)
    expect(refused.headers.get('cache-control')).toBe('private, no-store')
  }
})

it('checks the token before looking for the file, and refuses to upload with a read token', async () => {
  const missing = 'private/runs/12/missing.png'
  const asking = async (token?: string) =>
    request(`https://artifacts.test/${missing}`, token ? { headers: { authorization: `Bearer ${token}` } } : {})

  expect((await asking()).status).toBe(401)
  expect((await asking(await readTokenFor(key))).status).toBe(403)
  expect((await asking(await readTokenFor(missing))).status).toBe(404)

  expect((await put(key, await readTokenFor(key), 'x')).status).toBe(403)
})
