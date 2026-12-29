import { expect, it } from 'vitest'
import { flowWithFakeExecutor } from '../../tests/fakeExecutor.ts'
import { updateRun } from '../runs/store.ts'

/** Makes GitHub answer for the Personas only once released; `asked` resolves when a start waits for it. */
function slowGitHub(flow: ReturnType<typeof flowWithFakeExecutor>) {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const asked = new Promise<void>((resolve) => {
    flow.github.client.defaultBranchFolder = async () => {
      resolve()
      await held
      return []
    }
  })
  return { asked, release }
}

async function atTheSpecGate(label = 'persona:ux-engineer') {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_TRACK: 'full' })
  await flow.label(label)
  await flow.play()
  expect(flow.details().workItem).toMatchObject({ phase: 'spec', status: 'waiting_gate' })
  return flow
}

const attemptsAt = (flow: ReturnType<typeof flowWithFakeExecutor>, phase: string) =>
  flow.details().phaseRuns.filter((phaseRun) => phaseRun.phase === phase)

it('starts the next Phase once when a User approves twice while GitHub is slow', async () => {
  const flow = await atTheSpecGate()
  const { asked, release } = slowGitHub(flow)

  const first = flow.intake.approve(flow.found(), 'octo')
  await asked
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
  const { asked, release } = slowGitHub(flow)

  const approved = flow.intake.approve(flow.found(), 'octo')
  await asked
  await flow.intake.issueClosed('octo-org/web', 7)
  release()
  await approved

  expect(flow.details().workItem.status).toBe('closed')
  expect(attemptsAt(flow, 'plan')).toMatchObject([{ status: 'stopped' }])
  expect(flow.queued()).toEqual([])
})

it('drops a start that another Phase overtook while GitHub was slow', async () => {
  const flow = await atTheSpecGate()
  const { asked, release } = slowGitHub(flow)

  const approved = flow.intake.approve(flow.found(), 'octo')
  await asked
  await flow.intake.runAgain(flow.found(), 'triage')
  release()
  await approved

  expect(flow.details().workItem).toMatchObject({ phase: 'triage', status: 'running' })
  expect(flow.queued().map((run) => run.role)).toEqual(['Triager'])
})

/** A Review whose first Reviewer failed while the others still wait to run. */
async function atAFailedReview() {
  const flow = flowWithFakeExecutor()
  await flow.label('persona:ux-engineer')
  await flow.playRun(flow.queued()[0])
  await flow.playRun(flow.queued()[0])
  const [reviewer] = flow.queued()
  updateRun(flow.db, reviewer.id, { status: 'failed' })
  await flow.intake.hooks.ended(reviewer.id)
  expect(flow.details().workItem).toMatchObject({ phase: 'review', status: 'failed' })
  return flow
}

it('sends failed work back to Implement once when a User does so twice while GitHub is slow', async () => {
  const flow = await atAFailedReview()
  const { asked, release } = slowGitHub(flow)

  const first = flow.intake.sendBack(flow.found(), 'Fix the bug.', 'octo')
  await asked
  await expect(flow.intake.sendBack(flow.found(), 'Fix the bug.', 'octo')).rejects.toThrow(
    "WEB-1 doesn't wait for a decision.",
  )
  release()
  await first

  expect(attemptsAt(flow, 'implement')).toMatchObject([{ status: 'done' }, { status: 'running', note: 'Fix the bug.' }])
  expect(flow.queued().map((run) => run.role)).toEqual(['Builder'])
})

it('keeps a send-back note, and still chooses a Persona, when the manager restarts while GitHub is slow', async () => {
  const flow = await atTheSpecGate('persona:backend-engineer')
  const { asked } = slowGitHub(flow)
  void flow.intake.sendBack(flow.found(), 'Cover the mobile layout too.', 'octo')
  await asked

  flow.intake.recover()

  expect(flow.details().workItem).toMatchObject({
    phase: 'spec',
    status: 'failed',
    waitReason: 'Loveseat restarted while the Spec was starting. Retry starts it again.',
  })
  flow.github.client.defaultBranchFolder = async () => []
  await flow.intake.retry(flow.found())
  expect(attemptsAt(flow, 'spec')).toHaveLength(2)
  const [lead] = flow.queued()
  expect(lead).toMatchObject({ role: 'Lead', persona: 'Backend Engineer' })
  expect(lead.prompt).toContain('Cover the mobile layout too.\n\n— octo')
})

it('keeps a send-back note when the issue closes and reopens while GitHub is slow', async () => {
  const flow = await atTheSpecGate('persona:backend-engineer')
  const { asked, release } = slowGitHub(flow)
  const sentBack = flow.intake.sendBack(flow.found(), 'Cover the mobile layout too.', 'octo')
  await asked
  await flow.intake.issueClosed('octo-org/web', 7)
  release()
  await sentBack
  await flow.intake.issueReopened('octo-org/web', { number: 7, labels: [{ name: 'loveseat' }] })

  await flow.intake.approve(flow.found(), 'octo')

  expect(flow.queued()).toMatchObject([{ role: 'Lead', persona: 'Backend Engineer' }])
  expect(flow.queued()[0].prompt).toContain('Cover the mobile layout too.\n\n— octo')
})

it('leaves a Work Item with a Run under way alone when the manager restarts', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label()

  flow.intake.recover()

  expect(flow.details().workItem).toMatchObject({ phase: 'triage', status: 'running' })
  expect(attemptsAt(flow, 'triage')).toMatchObject([{ status: 'running' }])
})

/** Plays up to Integrate, which waits for GitHub to say whether the pull request merges cleanly. */
async function atASlowIntegrate() {
  const flow = flowWithFakeExecutor()
  let release = () => {}
  let asked = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const asking = new Promise<void>((resolve) => (asked = resolve))
  const read = flow.github.client.pullRequest
  flow.github.client.pullRequest = async (...args) => {
    if (flow.found().item.phase === 'integrate') {
      asked()
      await held
    }
    return read(...args)
  }
  await flow.label()
  const played = flow.play()
  await asking
  return { flow, played, read, release }
}

it('checks again whether the pull request merges cleanly on Retry of an Integrate that a restart cut off', async () => {
  const { flow, read } = await atASlowIntegrate()
  flow.intake.recover()
  flow.github.client.pullRequest = read

  await flow.intake.retry(flow.found())

  expect(attemptsAt(flow, 'integrate').map(({ status }) => status)).toEqual(['skipped'])
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })
})

it('stays closed when the issue closes while Integrate waits for GitHub', async () => {
  const { flow, played, release } = await atASlowIntegrate()

  await flow.intake.issueClosed('octo-org/web', 7)
  release()
  await played

  expect(flow.details().workItem).toMatchObject({ phase: 'integrate', status: 'closed' })
  expect(flow.queued()).toEqual([])
})

it("fails a send-back whose Runs can't be cancelled, and Retry starts it with its note", async () => {
  const flow = await atAFailedReview()
  flow.executor.cancel = async () => {
    throw new Error('Docker answered 500')
  }

  await flow.intake.sendBack(flow.found(), 'Fix the bug.', 'octo')

  const { workItem } = flow.details()
  expect(workItem).toMatchObject({ phase: 'implement', status: 'failed' })
  expect(workItem.waitReason).toContain("couldn't cancel Run")
  expect(workItem.waitReason).toContain('Docker answered 500')
  await flow.intake.retry(flow.found())
  expect(attemptsAt(flow, 'implement').at(-1)).toMatchObject({ status: 'running', note: 'Fix the bug.' })
  expect(flow.queued().at(-1)).toMatchObject({ role: 'Builder', status: 'queued' })
})

it('stays closed when the issue closes while a cancel fails', async () => {
  const flow = await atAFailedReview()
  flow.executor.cancel = async () => {
    flow.executor.cancel = async () => {}
    await flow.intake.issueClosed('octo-org/web', 7)
    throw new Error('Docker answered 500')
  }

  await flow.intake.sendBack(flow.found(), 'Fix the bug.', 'octo')

  expect(flow.details().workItem.status).toBe('closed')
})

it("starts no Skill Runner when the issue closes while GitHub reads the skill's SKILL.md", async () => {
  const flow = flowWithFakeExecutor()
  let release = () => {}
  let asked = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const asking = new Promise<void>((resolve) => (asked = resolve))
  flow.github.client.defaultBranchFile = async () => {
    asked()
    await held
    return '---\nname: Release notes\ndescription: Writes the release notes.\n---\n'
  }
  const labelled = flow.label('skill:release-notes')
  await asking

  await flow.intake.issueClosed('octo-org/web', 7)
  release()
  await labelled

  expect(flow.details().workItem).toMatchObject({ phase: 'implement', status: 'closed' })
  expect(attemptsAt(flow, 'implement')).toMatchObject([{ status: 'stopped', skill: null }])
  expect(flow.queued()).toEqual([])
})
