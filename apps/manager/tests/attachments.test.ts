import { showcaseFields, type RunnerResponse, type RunResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { recordAttachments } from '../src/artifacts/attachments.ts'
import { findProjectByKey, updateProject } from '../src/projects/store.ts'
import { findRunRow, updateRun } from '../src/runs/store.ts'
import { artifactsEnv, fakeArtifacts } from './fakeArtifacts.ts'
import { fakeDocker } from './fakeDocker.ts'
import { flowWithFakeExecutor } from './fakeExecutor.ts'
import { signIn, testApp } from './testApp.ts'

const privateFlow = () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_PREVIEW: '1' }, artifactsEnv)
  updateProject(flow.db, findProjectByKey(flow.db, 'WEB')!.id, { privateAttachments: true })
  return flow
}

it('keeps a private Project’s captures out of GitHub and gives the browser only the manager’s route', async () => {
  const flow = privateFlow()
  await flow.label()
  await flow.play()

  const details = flow.details()
  const showcaser = details.runs.find((run) => run.role === 'Showcaser')!
  expect([...flow.artifacts.files.keys()]).toEqual([
    `https://artifacts.test/private/runs/${showcaser.id}/check-1.png`,
    `https://artifacts.test/private/runs/${showcaser.id}/check-2.png`,
  ])
  expect(JSON.stringify(details)).not.toContain('/private/')
  const [first] = details.attachments
  expect(first.url).toBe(`https://loveseat.test/api/attachments/${first.id}/content`)
  const guide = showcaseFields.parse(details.contributions.find((one) => one.runId === showcaser.id)!.fields)
  expect(guide.checks[0].screenshot).toBe(first.url)

  const report = flow.github.comments.find((comment) => comment.body.startsWith('### Loveseat · WEB-1'))!.body
  expect(report).not.toContain('artifacts.test')
  expect(report).toContain('🔒 2 screenshots, only [in Loveseat](https://loveseat.test/work-items/WEB-1).')
})

it('grants a private upload with text that keeps it out of public places, and takes only this Run’s files', async () => {
  const flow = privateFlow()
  await flow.label()
  for (let [next] = flow.queued(); next.role !== 'Showcaser'; [next] = flow.queued()) await flow.playRun(next)
  const [showcaser] = flow.queued()
  updateRun(flow.db, showcaser.id, { status: 'running' })
  const run = () => findRunRow(flow.db, showcaser.id)!

  const granted = await flow.intake.attachmentUploadUrl(run(), 'a.png', 'image/png')
  expect(granted).toContain(`/upload/private/runs/${showcaser.id}/a.png?token=`)
  expect(granted).toContain(`**Private URL:** https://artifacts.test/private/runs/${showcaser.id}/a.png`)
  expect(granted).not.toMatch(/anyone|Public URL/)

  const check = { title: 'Dark mode', steps: ['Open it'], expected: 'It is dark.', result: 'pass' }
  const finish = (screenshot: string) =>
    flow.intake.finish(run(), 'x', 'showcased', { preview: null, checks: [{ ...check, screenshot }] })
  await expect(finish(`https://artifacts.test/private/runs/${showcaser.id + 1}/a.png`)).rejects.toThrow(
    'is no file of this Run',
  )
  flow.artifacts.files.set(`https://artifacts.test/private/runs/${showcaser.id}/a.png`, {
    contentType: 'image/png',
    size: 3,
  })
  await finish(`https://artifacts.test/private/runs/${showcaser.id}/a.png`)
  expect(flow.details().attachments).toMatchObject([{ runId: showcaser.id, name: 'a.png', size: 3 }])
})

it('serves a private attachment to signed-in Users only, passing ranges through', async () => {
  const artifacts = fakeArtifacts()
  const { app, db, executor } = testApp(artifactsEnv, fakeDocker().client, null, artifacts.client)
  const { cookie, send } = await signIn(app)
  const runner = (await (
    await send('POST', '/api/runners', { name: 'Claude', authKind: 'api_key', apiKey: 'sk-ant-x', concurrency: 1 })
  ).json()) as RunnerResponse
  const started = await send('POST', '/api/runs', {
    runnerId: runner.runner.id,
    repo: 'octo-org/web',
    branch: '',
    prompt: 'Hi',
    model: 'm',
  })
  const { run } = (await started.json()) as RunResponse
  await executor.idle()
  const url = `https://artifacts.test/private/runs/${run.id}/clip.mp4`
  await artifacts.client.upload(`private/runs/${run.id}/clip.mp4`, new TextEncoder().encode('0123456789'), 'video/mp4')
  recordAttachments(db, run.id, [
    { name: 'clip.mp4', url, contentType: 'video/mp4', size: 10 },
    { name: 'shot.png', url: `https://artifacts.test/runs/${run.id}/shot.png`, contentType: 'image/png', size: 1 },
  ])
  const shown = (await (await send('GET', `/api/runs/${run.id}`)).json()) as RunResponse
  const [clip, shot] = shown.attachments
  expect(clip.url).toBe(`https://loveseat.test/api/attachments/${clip.id}/content`)
  const content = (id: number, headers: Record<string, string> = {}) =>
    app.request(`/api/attachments/${id}/content`, { headers: { cookie, ...headers } })

  expect((await app.request(`/api/attachments/${clip.id}/content`)).status).toBe(401)
  expect((await content(shot.id)).status).toBe(404)
  expect((await content(9999)).status).toBe(404)

  const whole = await content(clip.id)
  expect(whole.status).toBe(200)
  expect(await whole.text()).toBe('0123456789')
  expect(Object.fromEntries(whole.headers)).toMatchObject({
    'content-type': 'video/mp4',
    'cache-control': 'private, max-age=300',
    'x-content-type-options': 'nosniff',
    'content-disposition': "inline; filename*=UTF-8''clip.mp4",
  })
  expect(whole.headers.get('content-security-policy')).toContain('sandbox')

  const part = await content(clip.id, { range: 'bytes=0-3' })
  expect(part.status).toBe(206)
  expect(part.headers.get('content-range')).toBe('bytes 0-3/10')
  expect(await part.text()).toBe('0123')
})
