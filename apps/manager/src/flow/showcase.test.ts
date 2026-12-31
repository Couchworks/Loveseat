import { expect, it } from 'vitest'
import { artifactsEnv } from '../../tests/fakeArtifacts.ts'
import { flowWithFakeExecutor, stubAgent, type Agent } from '../../tests/fakeExecutor.ts'
import { updateProject } from '../projects/store.ts'
import { findRunRow, updateRun } from '../runs/store.ts'
import { FlowRefused } from './context.ts'

type Flow = ReturnType<typeof flowWithFakeExecutor>

const showcaseOf = (flow: Flow) => flow.details().phaseRuns.find((phaseRun) => phaseRun.phase === 'showcase')

const { PREVIEW_HOST_SUFFIX: _, ...workerWithoutPreviews } = artifactsEnv

async function labelWithCaptures(flow: Flow) {
  await flow.label()
  updateProject(flow.db, flow.found().project.id, { previews: 'captures' })
}

/** Plays every Run before the Showcaser and marks the Showcaser running, as the executor would. */
async function startShowcaser(flow: Flow) {
  for (let [next] = flow.queued(); next.role !== 'Showcaser'; [next] = flow.queued()) await flow.playRun(next)
  const [showcaser] = flow.queued()
  updateRun(flow.db, showcaser.id, { status: 'running' })
  return findRunRow(flow.db, showcaser.id)!
}

it('runs Showcase with the artifacts Worker, and its guide and screenshots reach Validate and the Report', async () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_PREVIEW: '1' }, artifactsEnv)
  await flow.label()
  await flow.play()

  const details = flow.details()
  expect(showcaseOf(flow)).toMatchObject({ status: 'done' })
  expect(details.workItem).toMatchObject({
    phase: 'validate',
    status: 'waiting_validation',
    preview: { url: 'https://loveseat-web-1--web.preview.test/', source: 'upload' },
  })
  const showcaser = details.runs.find((run) => run.role === 'Showcaser')!
  expect(details.attachments).toMatchObject([
    { runId: showcaser.id, name: 'check-1.png', url: `https://artifacts.test/runs/${showcaser.id}/check-1.png` },
    { runId: showcaser.id, name: 'check-2.png', contentType: 'image/png', size: 16360 },
  ])
  const guide = details.contributions.find((contribution) => contribution.runId === showcaser.id)!.fields
  expect(guide).toMatchObject({
    preview: 'https://loveseat-web-1--web.preview.test/',
    checks: [{ result: 'pass' }, {}],
  })
  const report = flow.github.comments.find((comment) => comment.body.startsWith('### Loveseat · WEB-1'))!.body
  expect(report).toContain('**Preview:** https://loveseat-web-1--web.preview.test/')
  expect(report).toContain(
    `![Check 1: The change shows in the Preview](https://artifacts.test/runs/${showcaser.id}/check-1.png)`,
  )
})

it("refuses a guide with no checks, or with a screenshot or video that was never uploaded or is another Run's", async () => {
  const flow = flowWithFakeExecutor({}, artifactsEnv)
  await flow.label()
  const showcaser = await startShowcaser(flow)
  const finish = (fields: unknown) => flow.intake.finish(findRunRow(flow.db, showcaser.id)!, 'x', 'showcased', fields)
  const check = { title: 'Dark mode', steps: ['Open it'], expected: 'It is dark.', result: 'pass' }

  await expect(finish({ preview: null, checks: [] })).rejects.toThrow(/checks[\s\S]*They should look like/)
  await expect(
    finish({ preview: null, checks: [{ ...check, screenshot: `https://artifacts.test/runs/${showcaser.id}/a.png` }] }),
  ).rejects.toThrow('a.png is not uploaded')
  await expect(
    finish({ preview: null, checks: [{ ...check, screenshot: 'https://example.com/a.png' }] }),
  ).rejects.toThrow(FlowRefused)
  await expect(
    finish({
      preview: null,
      checks: [{ ...check, screenshot: null, video: `https://artifacts.test/runs/${showcaser.id}/a.mp4` }],
    }),
  ).rejects.toThrow('a.mp4 is not uploaded')
  await expect(
    finish({ preview: null, checks: [{ ...check, screenshot: null, video: `https://artifacts.test/runs/1/a.mp4` }] }),
  ).rejects.toThrow('is no file of this Run')
  expect(flow.details().contributions.some((contribution) => contribution.runId === showcaser.id)).toBe(false)
})

it('tells the Showcaser to run the declared preview build when no CI Preview of the head is used', async () => {
  const flow = flowWithFakeExecutor({}, artifactsEnv)
  await flow.label()
  const showcaser = await startShowcaser(flow)

  const brief = await flow.intake.readWorkItem(showcaser)
  expect(brief).toContain('`.loveseat/preview.json`, run its `build`')
  expect(brief).toContain('publish its `dir` with preview_upload')
  expect(brief).toContain("Without the file, build the site on the branch with the Project's own build")
  expect(showcaser.prompt).toContain('- preview_upload:')
  expect(showcaser.prompt).toContain('The browser tools')
  expect((await flow.intake.hooks.prepare(showcaser)).env.LOVESEAT_BROWSER).toBe('1')
})

it('runs a captures Showcase without PREVIEW_HOST_SUFFIX, by the declared command and with no browser or Preview', async () => {
  const flow = flowWithFakeExecutor({}, workerWithoutPreviews)
  await labelWithCaptures(flow)
  const showcaser = await startShowcaser(flow)

  for (const text of [showcaser.prompt!, await flow.intake.readWorkItem(showcaser)]) {
    expect(text).toContain('Read `.loveseat/captures.json` on the branch')
    expect(text).toContain("the repository's `AGENTS.md` for the arguments its command takes after `--`")
    expect(text).toContain('never mark a check `pass` on a video alone')
    expect(text).toContain('If `.loveseat/captures.json` is missing or invalid, or the command fails')
    expect(text).not.toContain('preview_upload')
    expect(text).not.toContain('browser')
    expect(text).toContain('"preview":null')
    expect(text).toContain('"video":"https://artifacts.example.com/runs/12/dark-mode.mp4"')
    expect(text).not.toContain('preview.example.com')
  }
  const { env } = await flow.intake.hooks.prepare(showcaser)
  expect(env).not.toHaveProperty('LOVESEAT_BROWSER')
  expect(env).not.toHaveProperty('LOVESEAT_PREVIEW_ACCESS')
  await expect(flow.intake.previewUpload(showcaser, 'site')).rejects.toThrow('shows captures, not a Preview')

  await flow.playRun(showcaser)
  expect(flow.details().workItem).toMatchObject({ status: 'waiting_validation', preview: null })
  expect(flow.details().attachments).toMatchObject([
    { name: 'check-1.png', contentType: 'image/png' },
    { name: 'check-1.mp4', url: `https://artifacts.test/runs/${showcaser.id}/check-1.mp4`, contentType: 'video/mp4' },
  ])
  const guide = flow.details().contributions.find((contribution) => contribution.runId === showcaser.id)!.fields
  expect(guide).toMatchObject({
    preview: null,
    checks: [
      { result: 'pass', video: `https://artifacts.test/runs/${showcaser.id}/check-1.mp4` },
      { result: 'not_checked' },
    ],
  })
})

it('skips a captures Showcase without the artifacts Worker', async () => {
  const flow = flowWithFakeExecutor()
  await labelWithCaptures(flow)
  await flow.play()
  expect(showcaseOf(flow)).toMatchObject({
    status: 'skipped',
    skippedReason: expect.stringContaining('Loveseat has no artifacts Worker'),
  })
})

it('sends a failed Showcase back to Implement with the note in the Builder’s brief', async () => {
  const flow = flowWithFakeExecutor({}, artifactsEnv)
  const showcaserBlocks: Agent = (run, workItem, shown) =>
    run.role === 'Showcaser'
      ? { tool: 'finish', input: { summary: 'No preview file.', outcome: 'blocked', fields: {} } }
      : stubAgent()(run, workItem, shown)
  await flow.label()
  await flow.play(showcaserBlocks)
  expect(flow.details().workItem).toMatchObject({ phase: 'showcase', status: 'failed' })

  await flow.intake.sendBack(flow.found(), 'Add `.loveseat/preview.json`.', 'octo')

  expect(showcaseOf(flow)).toMatchObject({ status: 'sent_back', decidedBy: 'octo' })
  expect(flow.details().workItem).toMatchObject({ phase: 'implement', status: 'running' })
  const [builder] = flow.queued()
  expect(builder.role).toBe('Builder')
  expect(builder.prompt).toContain('## Why this attempt runs\n\nAdd `.loveseat/preview.json`.')
})
