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

it('answers Accept before its Report is edited', async () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_PR: '12' })
  await flow.label()
  await flow.play()
  const report = flow.github.comments.find((comment) => comment.body.startsWith('### Loveseat · WEB-1'))!
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const edit = flow.github.client.updateComment
  flow.github.client.updateComment = async (...args) => {
    await held
    return edit(...args)
  }

  await flow.intake.accept(flow.found(), 'octo')

  expect(flow.details().workItem).toMatchObject({ status: 'done', pullRequest: { merged: true } })
  expect(flow.details().phaseRuns.findLast((phaseRun) => phaseRun.phase === 'validate')).toMatchObject({
    status: 'done',
  })
  expect(report.body).not.toContain('**Done.**')

  release()
  await flow.intake.idle()
  expect(report.body).toContain('**Done.** Pull request #12 is merged.')
})

it('keeps the Work Item waiting when GitHub refuses the merge', async () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_PR: '12' })
  await flow.label()
  await flow.play()
  flow.github.client.squashMerge = async () => {
    throw new Error('Pull Request is not mergeable')
  }

  await expect(flow.intake.accept(flow.found(), 'octo')).rejects.toThrow(
    'GitHub did not merge octo-org/web#12: Pull Request is not mergeable',
  )

  expect(flow.details().workItem).toMatchObject({ status: 'waiting_validation', pullRequest: { merged: false } })
  expect(flow.details().phaseRuns.findLast((phaseRun) => phaseRun.phase === 'validate')).toMatchObject({
    status: 'waiting_validation',
  })
})

async function waitingToAccept() {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_PR: '12' })
  await flow.label()
  await flow.play()
  return flow
}

function expectStillWaiting(flow: Awaited<ReturnType<typeof waitingToAccept>>) {
  expect(flow.github.merges).toEqual([])
  expect(flow.details().workItem).toMatchObject({ status: 'waiting_validation', pullRequest: { merged: false } })
}

it('merges on Accept when the checks passed, and when there are none', async () => {
  const passed = await waitingToAccept()
  passed.github.checks.set('head-of-12', { state: 'passed', pending: [], failed: [] })
  await passed.intake.accept(passed.found(), 'octo')
  expect(passed.details().workItem).toMatchObject({ status: 'done', pullRequest: { merged: true } })

  const none = await waitingToAccept()
  await none.intake.accept(none.found(), 'octo')
  expect(none.details().workItem).toMatchObject({ status: 'done', pullRequest: { merged: true } })
})

it('refuses Accept on a failed check, naming it', async () => {
  const flow = await waitingToAccept()
  flow.github.checks.set('head-of-12', { state: 'failed', pending: ['e2e'], failed: ['lint'] })

  await expect(flow.intake.accept(flow.found(), 'octo')).rejects.toThrow(
    'The checks of octo-org/web#12 failed: lint. Send it back to Implement to fix them.',
  )
  expectStillWaiting(flow)
})

it('refuses Accept while a check still runs, naming it', async () => {
  const flow = await waitingToAccept()
  flow.github.checks.set('head-of-12', { state: 'pending', pending: ['test'], failed: [] })

  await expect(flow.intake.accept(flow.found(), 'octo')).rejects.toThrow(
    'The checks of octo-org/web#12 still run: test. Accept it once they pass.',
  )
  expectStillWaiting(flow)
})

it('refuses Accept when the checks cannot be read', async () => {
  const flow = await waitingToAccept()
  flow.github.checks.set('head-of-12', new Error('Bad credentials'))

  await expect(flow.intake.accept(flow.found(), 'octo')).rejects.toThrow(
    'Loveseat could not read the checks of octo-org/web#12, so it did not merge: Bad credentials',
  )
  expectStillWaiting(flow)
})

it('merges only the commit whose checks it read', async () => {
  const flow = await waitingToAccept()
  flow.github.headShas.set(12, 'abc123')
  flow.github.checks.set('abc123', { state: 'passed', pending: [], failed: [] })
  const readChecks = flow.github.client.commitChecks
  flow.github.client.commitChecks = async (...args) => {
    const checks = await readChecks(...args)
    flow.github.headShas.set(12, 'def456')
    return checks
  }

  await expect(flow.intake.accept(flow.found(), 'octo')).rejects.toThrow(
    'GitHub did not merge octo-org/web#12: Head branch was modified.',
  )
  expectStillWaiting(flow)

  flow.github.client.commitChecks = readChecks
  flow.github.checks.set('def456', { state: 'passed', pending: [], failed: [] })
  await flow.intake.accept(flow.found(), 'octo')
  expect(flow.github.merges).toMatchObject([{ number: 12, sha: 'def456' }])
})
