import { expect, it } from 'vitest'
import { flowWithFakeExecutor } from '../../tests/fakeExecutor.ts'
import { updateRun } from '../runs/store.ts'

/** Makes GitHub answer for the Personas only once released. */
function slowGitHub(flow: ReturnType<typeof flowWithFakeExecutor>) {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  flow.github.client.defaultBranchFolder = async () => {
    await held
    return []
  }
  return release
}

async function atTheSpecGate() {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_TRACK: 'full' })
  await flow.label('persona:ux-engineer')
  await flow.play()
  expect(flow.details().workItem).toMatchObject({ phase: 'spec', status: 'waiting_gate' })
  return flow
}

const attemptsAt = (flow: ReturnType<typeof flowWithFakeExecutor>, phase: string) =>
  flow.details().phaseRuns.filter((phaseRun) => phaseRun.phase === phase)

it('starts the next Phase once when a User approves twice while GitHub is slow', async () => {
  const flow = await atTheSpecGate()
  const release = slowGitHub(flow)

  const first = flow.intake.approve(flow.found(), 'octo')
  await expect(flow.intake.approve(flow.found(), 'octo')).rejects.toThrow("WEB-1 doesn't wait for an approval.")
  expect(flow.details().workItem).toMatchObject({ phase: 'plan', status: 'running' })
  release()
  await first

  expect(attemptsAt(flow, 'spec')).toHaveLength(1)
  expect(attemptsAt(flow, 'plan')).toHaveLength(1)
  expect(flow.queued().map((run) => run.role)).toEqual([
    'Simplest Planner',
    'Robust Planner',
    'Experience Planner',
    'UX Engineer',
  ])
})

it('starts nothing when the issue closes while GitHub is slow', async () => {
  const flow = await atTheSpecGate()
  const release = slowGitHub(flow)

  const approved = flow.intake.approve(flow.found(), 'octo')
  await flow.intake.issueClosed('octo-org/web', 7)
  release()
  await approved

  expect(flow.details().workItem.status).toBe('closed')
  expect(attemptsAt(flow, 'plan')).toEqual([])
  expect(flow.queued()).toEqual([])
})

it('drops a start that another Phase overtook while GitHub was slow', async () => {
  const flow = await atTheSpecGate()
  const release = slowGitHub(flow)

  const approved = flow.intake.approve(flow.found(), 'octo')
  await flow.intake.runAgain(flow.found(), 'triage')
  release()
  await approved

  expect(flow.details().workItem).toMatchObject({ phase: 'triage', status: 'running' })
  expect(flow.queued().map((run) => run.role)).toEqual(['Triager'])
})

it('sends failed work back to Implement once when a User does so twice while GitHub is slow', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label('persona:ux-engineer')
  await flow.playRun(flow.queued()[0])
  await flow.playRun(flow.queued()[0])
  const [reviewer] = flow.queued()
  updateRun(flow.db, reviewer.id, { status: 'failed' })
  await flow.intake.hooks.ended(reviewer.id)
  expect(flow.details().workItem).toMatchObject({ phase: 'review', status: 'failed' })
  const release = slowGitHub(flow)

  const first = flow.intake.sendBack(flow.found(), 'Fix the bug.', 'octo')
  await expect(flow.intake.sendBack(flow.found(), 'Fix the bug.', 'octo')).rejects.toThrow(
    "WEB-1 doesn't wait for a decision.",
  )
  release()
  await first

  expect(attemptsAt(flow, 'implement')).toMatchObject([{ status: 'done' }, { status: 'running', note: 'Fix the bug.' }])
  expect(flow.queued().map((run) => run.role)).toEqual(['Builder'])
})

it('offers a Retry when the manager restarted while a Phase was starting', async () => {
  const flow = await atTheSpecGate()
  slowGitHub(flow)
  void flow.intake.approve(flow.found(), 'octo')

  flow.intake.recover()

  expect(flow.details().workItem).toMatchObject({ phase: 'plan', status: 'failed' })
  flow.github.client.defaultBranchFolder = async () => []
  await flow.intake.retry(flow.found())
  expect(attemptsAt(flow, 'plan')).toMatchObject([{ status: 'running', persona: 'UX Engineer' }])
})
