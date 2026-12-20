import type { RunnerResponse, RunResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { cookieFrom, testApp } from './testApp.ts'

it('creates a Runner and a Run, then streams the stored transcript', async () => {
  const { app, executor } = testApp()
  const cookie = cookieFrom(await app.request('/auth/dev'), 'loveseat_session')!
  const send = (path: string, body: unknown) =>
    app.request(path, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })

  const created = await send('/api/runners', {
    name: 'Claude',
    authKind: 'api_key',
    apiKey: 'sk-ant-dummy',
    concurrency: 1,
  })
  expect(created.status).toBe(201)
  const { runner } = (await created.json()) as RunnerResponse
  expect(JSON.stringify(runner)).not.toContain('sk-ant-dummy')

  const started = await send('/api/runs', {
    runnerId: runner.id,
    repo: 'octocat/Hello-World',
    branch: 'loveseat/demo',
    prompt: 'Summarise the repo',
    model: 'sonnet',
  })
  expect(started.status).toBe(201)
  const { run } = (await started.json()) as RunResponse
  await executor.idle()

  const read = await app.request(`/api/runs/${run.id}`, { headers: { cookie } })
  expect(((await read.json()) as RunResponse).run).toMatchObject({
    status: 'succeeded',
    runnerName: 'Claude',
    costUsd: 0.0412,
  })

  const stream = await app.request(`/api/runs/${run.id}/events`, { headers: { cookie } })
  expect(stream.headers.get('x-accel-buffering')).toBe('no')
  const events = await stream.text()
  expect(events.match(/^event: entry$/gm)).toHaveLength(11)
  expect(events).toMatch(/event: status\ndata: .*"status":"succeeded"/)
  expect(events).toMatch(/event: end/)
})
