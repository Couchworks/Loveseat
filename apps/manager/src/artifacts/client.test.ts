import { readProblem, verifyReadToken } from '@loveseat/shared'
import { afterEach, expect, it, vi } from 'vitest'
import { loadConfig } from '../config.ts'
import { httpArtifactsClient } from './client.ts'
import { attachmentKey, attachmentUpload } from './uploads.ts'

const artifacts = loadConfig({
  NODE_ENV: 'test',
  ARTIFACTS_URL: 'https://artifacts.test',
  WORKER_ARTIFACTS_URL: 'http://host.docker.internal:8787',
  ARTIFACTS_SIGNING_SECRET: 'secret',
}).artifacts!

afterEach(() => vi.unstubAllGlobals())

function stubWorker() {
  const requests: Request[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    requests.push(new Request(url, init))
    return new Response(null, { headers: { 'content-type': 'image/png', 'content-length': '4' } })
  })
  return requests
}

/** Whether the Worker would serve this request: its key as `apps/artifacts/src/index.ts` derives it from the path. */
async function workerAccepts(request: Request) {
  const key = decodeURIComponent(new URL(request.url).pathname).slice(1)
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]
  const grant = token ? await verifyReadToken('secret', token) : null
  return grant !== null && readProblem(grant, key, Math.floor(Date.now() / 1000)) === null
}

it('reads a private file with a read token for the key the Worker checks', async () => {
  const requests = stubWorker()
  const client = httpArtifactsClient(artifacts)
  const { url } = await attachmentUpload(artifacts, 12, 'check-1.png', 'image/png', true)

  expect(await client.stat(url)).toEqual({ contentType: 'image/png', size: 4 })
  await client.readPrivate(attachmentKey(12, 'check-1.png', true), { headers: { range: 'bytes=0-3' } })

  expect(requests.map((request) => [request.method, request.url])).toEqual([
    ['HEAD', 'https://artifacts.test/private/runs/12/check-1.png'],
    ['GET', 'https://artifacts.test/private/runs/12/check-1.png'],
  ])
  expect(requests[1].headers.get('range')).toBe('bytes=0-3')
  for (const request of requests) expect(await workerAccepts(request)).toBe(true)
})
