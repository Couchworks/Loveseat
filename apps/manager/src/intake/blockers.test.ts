import { expect, it } from 'vitest'
import { flowWithFakeExecutor } from '../../tests/fakeExecutor.ts'
import { listWorkItems } from '../workItems/store.ts'

const repo = 'octo-org/web'
const issue = `${repo}#7`
const sameRepoBlocker = { repo, number: 3 }
const otherRepoBlocker = { repo: 'other-org/api', number: 5 }

async function heldFlow() {
  const flow = flowWithFakeExecutor()
  flow.github.blockers.set(issue, [sameRepoBlocker, otherRepoBlocker])
  await flow.label()
  await flow.intake.idle()
  return flow
}

const triageStarted = (flow: ReturnType<typeof flowWithFakeExecutor>) => {
  expect(flow.details().workItem).toMatchObject({ phase: 'triage', status: 'running' })
  expect(flow.details().phaseRuns.map((phaseRun) => phaseRun.phase)).toEqual(['triage'])
  expect(flow.queued().map((run) => run.role)).toEqual(['Triager'])
}

it('holds a labelled issue GitHub says is blocked by open issues, and says so on the issue', async () => {
  const flow = await heldFlow()

  expect(flow.details().workItem).toMatchObject({
    phase: 'triage',
    status: 'waiting_blocker',
    waitReason:
      'Blocked by #3 and other-org/api#5, still open. Triage starts once they close or their links are removed.',
  })
  expect(flow.details().phaseRuns).toEqual([])
  expect(flow.queued()).toEqual([])
  const [report] = flow.github.comments
  expect(report.body).toContain('**Waiting:** Blocked by #3 and other-org/api#5, still open.')
  expect(report.body).not.toContain('Inbox')
})

it('keeps holding while another blocker is open', async () => {
  const flow = await heldFlow()

  flow.github.closedIssues.add(`${repo}#3`)
  await flow.intake.blockerClosed(42, repo, 3)

  expect(flow.details().workItem).toMatchObject({
    status: 'waiting_blocker',
    waitReason: 'Blocked by other-org/api#5, still open. Triage starts once it closes or its link is removed.',
  })
})

it('starts Triage when the last blocker closes, even before GitHub lists it closed', async () => {
  const flow = await heldFlow()
  flow.github.closedIssues.add(`${repo}#3`)

  await flow.intake.blockerClosed(42, otherRepoBlocker.repo, otherRepoBlocker.number)

  triageStarted(flow)
})

it("checks a held Work Item of another installation when a blocker closes, though that blocker's list omits it", async () => {
  const flow = await heldFlow()
  flow.github.blockers.delete(issue)
  flow.github.client.blockedIssues = async () => []

  await flow.intake.blockerClosed(99, 'third-org/lib', 1)

  triageStarted(flow)
})

it('starts Triage when the last blocker is unlinked', async () => {
  const flow = await heldFlow()

  flow.github.blockers.set(issue, [sameRepoBlocker])
  await flow.intake.dependenciesChanged({ repo, number: 7 }, sameRepoBlocker)

  triageStarted(flow)
})

it("holds when GitHub can't list the blockers, and checks again when labelled again", async () => {
  const flow = flowWithFakeExecutor()
  flow.github.blockers.set(issue, new Error('GitHub is down'))
  await flow.label()

  expect(flow.details().workItem).toMatchObject({
    status: 'waiting_blocker',
    waitReason: "Loveseat couldn't read this issue's blockers from GitHub. Adding the label again checks again.",
  })

  flow.github.blockers.delete(issue)
  await flow.label()

  triageStarted(flow)
  expect(listWorkItems(flow.db)).toHaveLength(1)
})

it('checks every held Work Item again at startup', async () => {
  const flow = await heldFlow()

  flow.github.blockers.delete(issue)
  await flow.intake.recheckHeld()

  triageStarted(flow)
})

it('starts Triage once when two checks race', async () => {
  const flow = await heldFlow()
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  flow.github.client.openBlockers = async () => {
    await held
    return []
  }

  const checks = Promise.all([flow.intake.recheckHeld(), flow.intake.dependenciesChanged({ repo, number: 7 })])
  release()
  await checks

  triageStarted(flow)
})

it('holds again, rather than waiting at a Gate, when its issue reopens', async () => {
  const flow = await heldFlow()

  await flow.intake.issueClosed(repo, 7)
  expect(flow.details().workItem.status).toBe('closed')
  await flow.intake.issueReopened(repo, { number: 7, labels: [{ name: 'loveseat' }] })

  expect(flow.details().workItem).toMatchObject({ status: 'waiting_blocker', phase: 'triage' })
  expect(flow.details().phaseRuns).toEqual([])
})

it('keeps holding once its blockers clear if the label was removed meanwhile', async () => {
  const flow = await heldFlow()

  flow.intake.issueUnlabeled(repo, 'loveseat', 7)
  flow.github.blockers.delete(issue)
  await flow.intake.recheckHeld()

  expect(flow.details().workItem).toMatchObject({
    status: 'waiting_blocker',
    waitReason:
      'Its blockers are clear, but its issue no longer has the `loveseat` label: add it again to start Triage.',
  })
  expect(flow.queued()).toEqual([])
})
