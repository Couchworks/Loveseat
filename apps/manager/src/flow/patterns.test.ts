import { expect, it } from 'vitest'
import { flowWithFakeExecutor, stubAgent, type Agent } from '../../tests/fakeExecutor.ts'

const phasesOf = (flow: ReturnType<typeof flowWithFakeExecutor>) =>
  flow.details().phaseRuns.map(({ phase, status, loop }) => ({ phase, status, loop }))

it('skips Spec and Plan on the small Track', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label()
  const roles = await flow.play()

  expect(roles[0]).toBe('Triager')
  expect(roles[1]).toBe('Builder')
  expect(flow.details().phaseRuns.slice(1, 3)).toMatchObject([
    { phase: 'spec', status: 'skipped', skippedReason: 'Skipped on the small Track.' },
    { phase: 'plan', status: 'skipped' },
  ])
  expect(flow.details().workItem).toMatchObject({ track: 'small', phase: 'validate', status: 'waiting_validation' })
})

it("starts the Plan's lead only after every Planner finished, with their plans in its brief", async () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_TRACK: 'full' })
  await flow.label()
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')

  const planners = flow.queued()
  expect(planners.map((run) => run.role)).toEqual(['Simplest Planner', 'Robust Planner', 'Experience Planner'])
  await flow.playRun(planners[0])
  await flow.playRun(planners[1])
  expect(flow.queued().map((run) => run.role)).toEqual(['Experience Planner'])

  await flow.playRun(planners[2])
  const [lead] = flow.queued()
  expect(lead).toMatchObject({ role: 'Lead', step: 'lead', model: 'opus' })
  expect(lead.prompt).toContain("## The Panel's Contributions")
  for (const planner of planners) expect(lead.prompt).toContain(`### ${planner.role}`)
})

it('loops a `fix` from Review back to Implement at most twice, then goes on with the Findings open', async () => {
  const flow = flowWithFakeExecutor()
  const alwaysFix: Agent = (run, workItem, shown) => {
    if (run.role !== 'Lead') return stubAgent()(run, workItem, shown)
    const ids = [...workItem.matchAll(/### Finding (\d+)[^\n]*\n\n[^\n]*undecided/g)].map((match) => Number(match[1]))
    const decisions = ids.map((finding) => ({ finding, decision: 'fix', reason: 'Still wrong.' }))
    return { tool: 'finish', input: { summary: 'Fix them.', outcome: 'triaged', fields: { decisions } } }
  }
  await flow.label()
  await flow.play(alwaysFix)

  const reviews = phasesOf(flow).filter((phaseRun) => phaseRun.phase === 'review' || phaseRun.phase === 'implement')
  expect(reviews).toEqual([
    { phase: 'implement', status: 'done', loop: 0 },
    { phase: 'review', status: 'done', loop: 0 },
    { phase: 'implement', status: 'done', loop: 1 },
    { phase: 'review', status: 'done', loop: 1 },
    { phase: 'implement', status: 'done', loop: 2 },
    { phase: 'review', status: 'done', loop: 2 },
  ])
  expect(flow.details().findings.filter((finding) => finding.loop === 2 && finding.decision === 'fix')).toHaveLength(2)
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', reviewLoop: 2 })
})

it('skips Integrate when the pull request merges cleanly', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label()
  await flow.play()

  expect(flow.details().phaseRuns.find((phaseRun) => phaseRun.phase === 'integrate')).toMatchObject({
    status: 'skipped',
    skippedReason: 'The pull request merges cleanly into the main branch.',
  })
  expect(flow.details().runs.some((run) => run.role === 'Integrator')).toBe(false)
})

it('retries a Review whose Lead finished blocked by running only the Lead again, over the same Findings', async () => {
  const flow = flowWithFakeExecutor()
  let blockedOnce = false
  const leadBlocksOnce: Agent = (run, workItem, shown) => {
    if (run.role !== 'Lead' || blockedOnce) return stubAgent()(run, workItem, shown)
    blockedOnce = true
    return { tool: 'finish', input: { summary: 'Stuck.', outcome: 'blocked', fields: {} } }
  }
  await flow.label()
  await flow.play(leadBlocksOnce)
  expect(flow.details().workItem).toMatchObject({
    phase: 'review',
    status: 'failed',
    waitReason: 'The Lead finished blocked. Read its Contribution, then Retry.',
  })

  await flow.intake.retry(flow.found())
  const roles = await flow.play()

  expect(roles.slice(0, 2)).toEqual(['Lead', 'Builder'])
  expect(phasesOf(flow).filter((phaseRun) => phaseRun.phase === 'review')).toEqual([
    { phase: 'review', status: 'done', loop: 0 },
    { phase: 'review', status: 'done', loop: 1 },
  ])
  expect(flow.details().findings.map(({ loop, decision }) => `${loop} ${decision}`)).toEqual([
    '0 fix',
    '0 fix',
    '1 dismiss',
    '1 dismiss',
  ])
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })
})
