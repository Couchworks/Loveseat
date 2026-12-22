import { expect, it } from 'vitest'
import { artifactsEnv } from '../../tests/fakeArtifacts.ts'
import { flowWithFakeExecutor, stubAgent, type Agent } from '../../tests/fakeExecutor.ts'
import { findRunRow, updateRun } from '../runs/store.ts'
import { FlowRefused } from './context.ts'

const showcaseOf = (flow: ReturnType<typeof flowWithFakeExecutor>) =>
  flow.details().phaseRuns.find((phaseRun) => phaseRun.phase === 'showcase')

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

it('refuses a guide with no checks, or with a screenshot that was never uploaded', async () => {
  const flow = flowWithFakeExecutor({}, artifactsEnv)
  await flow.label()
  for (let [next] = flow.queued(); next.role !== 'Showcaser'; [next] = flow.queued()) await flow.playRun(next)
  const [showcaser] = flow.queued()
  updateRun(flow.db, showcaser.id, { status: 'running' })
  const finish = (fields: unknown) => flow.intake.finish(findRunRow(flow.db, showcaser.id)!, 'x', 'showcased', fields)
  const check = { title: 'Dark mode', steps: ['Open it'], expected: 'It is dark.', result: 'pass' }

  await expect(finish({ preview: null, checks: [] })).rejects.toThrow(/checks[\s\S]*They should look like/)
  await expect(
    finish({ preview: null, checks: [{ ...check, screenshot: `https://artifacts.test/runs/${showcaser.id}/a.png` }] }),
  ).rejects.toThrow('a.png is not uploaded')
  await expect(
    finish({ preview: null, checks: [{ ...check, screenshot: 'https://example.com/a.png' }] }),
  ).rejects.toThrow(FlowRefused)
  expect(flow.details().contributions.some((contribution) => contribution.runId === showcaser.id)).toBe(false)
})

it('tells the Showcaser to run the declared preview build when no CI Preview of the head is used', async () => {
  const flow = flowWithFakeExecutor({}, artifactsEnv)
  await flow.label()
  for (let [next] = flow.queued(); next.role !== 'Showcaser'; [next] = flow.queued()) await flow.playRun(next)
  const [showcaser] = flow.queued()
  updateRun(flow.db, showcaser.id, { status: 'running' })

  const brief = await flow.intake.readWorkItem(findRunRow(flow.db, showcaser.id)!)
  expect(brief).toContain('`.loveseat/preview.json`, run its `build`')
  expect(brief).toContain('publish its `dir` with preview_upload')
  expect(brief).toContain("Without the file, build the site on the branch with the Project's own build")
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
