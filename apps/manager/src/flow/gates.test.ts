import { expect, it } from 'vitest'
import { flowWithFakeExecutor } from '../../tests/fakeExecutor.ts'

async function atTheSpecGate(env: Record<string, string> = {}) {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_TRACK: 'full', ...env })
  await flow.label()
  await flow.play()
  return flow
}

it('waits at an approve Gate, and Approve advances to the next Phase', async () => {
  const flow = await atTheSpecGate()
  expect(flow.details().workItem).toMatchObject({ phase: 'spec', status: 'waiting_gate' })
  expect(flow.queued()).toEqual([])

  await flow.intake.approve(flow.found(), 'octo')

  expect(flow.details().workItem).toMatchObject({ phase: 'plan', status: 'running' })
  expect(flow.details().phaseRuns.find((phaseRun) => phaseRun.phase === 'spec')).toMatchObject({
    status: 'done',
    decidedBy: 'octo',
  })
})

it('sends the Phase back to run again with the note in its brief', async () => {
  const flow = await atTheSpecGate()

  await flow.intake.sendBack(flow.found(), 'Cover the mobile layout too.', 'octo')

  const specs = flow.details().phaseRuns.filter((phaseRun) => phaseRun.phase === 'spec')
  expect(specs).toMatchObject([
    { attempt: 1, status: 'sent_back', decidedBy: 'octo' },
    { attempt: 2, status: 'running', note: 'Cover the mobile layout too.', noteBy: 'octo' },
  ])
  const [rerun] = flow.queued()
  expect(rerun.role).toBe('Lead')
  expect(rerun.prompt).toContain('## Why this attempt runs\n\nCover the mobile layout too.')
})

it('pauses the Phase on a Question and resumes it with a new Run once answered', async () => {
  const flow = await atTheSpecGate({ LOVESEAT_STUB_ASK: '1' })
  expect(flow.details().workItem).toMatchObject({ phase: 'spec', status: 'waiting_question' })
  expect(flow.queued()).toEqual([])

  const [question] = flow.details().questions
  await flow.intake.answer(question.id, 'Yes, mobile too.', 'octo')

  const [resumed] = flow.queued()
  expect(resumed).toMatchObject({ role: 'Lead', phaseRunId: flow.details().phaseRuns[1].id })
  expect(resumed.prompt).toContain('**Answer from octo:**\n\nYes, mobile too.')
  await flow.play()
  expect(flow.details().workItem).toMatchObject({ phase: 'spec', status: 'waiting_gate' })
})

it('merges the pull request on Accept and ends the Work Item done', async () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_PR: '12' })
  await flow.label()
  await flow.play()
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })

  await flow.intake.accept(flow.found(), 'octo')

  expect(flow.github.merges).toMatchObject([
    { repo: 'octo-org/web', number: 12, title: 'WEB-1: Add a dark mode (#12)' },
  ])
  expect(flow.details().workItem).toMatchObject({
    status: 'done',
    pullRequest: { number: 12, url: 'https://github.com/octo-org/web/pull/12', merged: true },
  })
})
