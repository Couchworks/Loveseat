import { expect, it } from 'vitest'
import { bytes, request, store } from './helpers.ts'

const body = '0123456789abcdefghij'
const url = 'https://artifacts.test/runs/7/clip.mp4'

it('answers a Range request with exactly those bytes', async () => {
  await store('runs/7/clip.mp4', body, 'video/mp4')
  const ranged = (range: string) => request(url, { headers: { range } })

  const first = await ranged('bytes=0-9')
  expect(first.status).toBe(206)
  expect(first.headers.get('content-range')).toBe('bytes 0-9/20')
  expect(first.headers.get('content-length')).toBe('10')
  expect(first.headers.get('content-type')).toBe('video/mp4')
  expect(await bytes(first)).toBe('0123456789')

  const last = await ranged('bytes=-5')
  expect(last.headers.get('content-range')).toBe('bytes 15-19/20')
  expect(await bytes(last)).toBe('fghij')

  const rest = await ranged('bytes=5-')
  expect(rest.headers.get('content-range')).toBe('bytes 5-19/20')
  expect(await bytes(rest)).toBe('56789abcdefghij')

  const past = await ranged('bytes=20-')
  expect(past.status).toBe(416)
  expect(past.headers.get('content-range')).toBe('bytes */20')

  const malformed = await ranged('bytes=0-1,4-5')
  expect(malformed.status).toBe(200)
  expect(await bytes(malformed)).toBe(body)
})

it('says it takes ranges and lets a video opened on its own play', async () => {
  await store('runs/7/clip.mp4', body, 'video/mp4')

  for (const method of ['GET', 'HEAD']) {
    const response = await request(url, { method })
    expect(response.status).toBe(200)
    expect(response.headers.get('accept-ranges')).toBe('bytes')
    expect(response.headers.get('content-length')).toBe('20')
    expect(response.headers.get('content-security-policy')).toContain("media-src 'self'")
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  }
})

it('answers 304 when the browser already has the file', async () => {
  await store('runs/7/clip.mp4', body, 'video/mp4')
  const etag = (await request(url, { method: 'HEAD' })).headers.get('etag') ?? ''

  const again = await request(url, { headers: { 'if-none-match': etag } })
  expect(again.status).toBe(304)
  expect(await again.text()).toBe('')
})

it('never reaches a private file from /runs/', async () => {
  await store('private/runs/7/secret.png', 'secret')

  expect((await request('https://artifacts.test/runs/..%2Fprivate%2Fruns%2F7%2Fsecret.png')).status).toBe(404)
  expect((await request('https://artifacts.test/runs/../private/runs/7/secret.png')).status).toBe(401)
})
