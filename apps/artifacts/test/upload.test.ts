import { expect, it } from 'vitest'
import { put, request, tokenFor } from './helpers.ts'

it('stores a signed upload and serves it publicly with its content type and long caching', async () => {
  const token = await tokenFor({ key: 'runs/12/shot.png' })

  expect((await put('runs/12/shot.png', token, 'png-bytes')).status).toBe(201)

  const served = await request('https://artifacts.test/runs/12/shot.png')
  expect(served.status).toBe(200)
  expect(served.headers.get('content-type')).toBe('image/png')
  expect(served.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
  expect(new TextDecoder().decode(await served.arrayBuffer())).toBe('png-bytes')
})

it('rejects an expired, wrongly scoped, wrongly typed, oversized or forged upload', async () => {
  const key = 'runs/99/shot.png'
  const expired = await tokenFor({ key, expiresAt: Math.floor(Date.now() / 1000) - 1 })
  const otherKey = await tokenFor({ key: 'runs/98/shot.png' })
  const otherPrefix = await tokenFor({ key: 'previews/web/loveseat-web-2/', prefix: true })
  const forged = await tokenFor({ key }, 'not-the-secret')
  const good = await tokenFor({ key })

  expect((await put(key, expired, 'x')).status).toBe(403)
  expect((await put(key, otherKey, 'x')).status).toBe(403)
  expect((await put('previews/web/loveseat-web-1/index.html', otherPrefix, 'x', 'image/png')).status).toBe(403)
  expect((await put(key, good, 'x', 'text/html')).status).toBe(403)
  expect((await put(key, good, 'x'.repeat(1025))).status).toBe(413)
  expect((await put(key, forged, 'x')).status).toBe(403)
  expect((await put(key, '', 'x')).status).toBe(401)
  expect((await request(`https://artifacts.test/${key}`)).status).toBe(404)
})
