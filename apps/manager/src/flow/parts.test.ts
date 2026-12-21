import { expect, it } from 'vitest'
import { flowWithFakeExecutor, stubAgent, type Agent } from '../../tests/fakeExecutor.ts'

/** A full-Track Work Item whose approved Plan splits Implement into 3 Parts, Part 3 after Parts 1 and 2. */
async function splitImplement(agent?: Agent) {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_TRACK: 'full', LOVESEAT_STUB_PARTS: '3' })
  await flow.label()
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')
  if (agent) await flow.play(agent)
  return flow
}

const blockingOnce = (blocks: (run: Parameters<Agent>[0]) => boolean): Agent => {
  let blocked = false
  return (run, workItem, shown) => {
    if (blocked || !blocks(run)) return stubAgent()(run, workItem, shown)
    blocked = true
    return { tool: 'finish', input: { summary: 'Stuck.', outcome: 'blocked', fields: {} } }
  }
}

const implementRuns = (flow: Awaited<ReturnType<typeof splitImplement>>, loop = 0) => {
  const { phaseRuns, runs } = flow.details()
  const implement = phaseRuns.find((phaseRun) => phaseRun.phase === 'implement' && phaseRun.loop === loop)!
  return runs.filter((run) => run.phaseRunId === implement.id).reverse()
}

const report = (flow: Awaited<ReturnType<typeof splitImplement>>) =>
  flow.github.comments.find((comment) => comment.body.startsWith('### Loveseat · WEB-1'))!.body

it('builds the Parts in dependency order, then one Integrator opens the pull request', async () => {
  const flow = await splitImplement()

  const ready = flow.queued()
  expect(ready.map(({ role, step, part, branch }) => ({ role, step, part, branch }))).toEqual([
    { role: 'Builder', step: 'panel', part: 1, branch: 'loveseat/WEB-1-plan-3-part-1' },
    { role: 'Builder', step: 'panel', part: 2, branch: 'loveseat/WEB-1-plan-3-part-2' },
  ])
  expect((await flow.intake.hooks.prepare(ready[0])).env.LOVESEAT_BASE_BRANCH).toBe('loveseat/WEB-1')
  await flow.intake.idle()
  expect(report(flow)).toContain('| 3. Stub Part 3 | `loveseat/WEB-1-plan-3-part-3` | ⏳ waiting for Parts 1 and 2 |')

  await flow.playRun(ready[0])
  expect(flow.queued().map((run) => run.part)).toEqual([2])

  await flow.playRun(ready[1])
  const [third] = flow.queued()
  expect(third).toMatchObject({ part: 3, branch: 'loveseat/WEB-1-plan-3-part-3' })
  expect(third.prompt).toContain('merge it first with `git merge origin/loveseat/WEB-1-plan-3-part-1`')
  expect(third.prompt).toContain('## What the Parts yours builds on did\n\n### Part 1: Stub Part 1')
  expect(third.prompt).toContain('It built Part 2 of 3.')
  expect(third.prompt).toContain('Open no pull request.')

  await flow.playRun(third)
  const [integrator] = flow.queued()
  expect(integrator).toMatchObject({ role: 'Integrator', step: 'lead', part: null, branch: 'loveseat/WEB-1' })
  for (const n of [1, 2, 3]) expect(integrator.prompt).toContain(`branch \`loveseat/WEB-1-plan-3-part-${n}\``)

  await flow.playRun(integrator)
  expect(flow.details().workItem).toMatchObject({ phase: 'review', pullRequest: { number: 1 } })
  expect(report(flow)).toContain('| Integrator | `loveseat/WEB-1` | ✅ done |')

  await flow.play()
  expect(implementRuns(flow, 1).map(({ role, part, branch }) => ({ role, part, branch }))).toEqual([
    { role: 'Builder', part: null, branch: 'loveseat/WEB-1' },
  ])
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })
})

it('fails Implement when a Part blocks, keeps the other Parts, and Retry runs only what is missing', async () => {
  const flow = await splitImplement(blockingOnce((run) => run.part === 1))

  expect(flow.details().workItem).toMatchObject({
    phase: 'implement',
    status: 'failed',
    waitReason:
      "Part 1's Builder finished blocked. Read its Contribution, then Retry. Parts that are done or still running are kept.",
  })
  expect(implementRuns(flow).map(({ part, status }) => `${part?.number} ${status}`)).toEqual([
    '1 succeeded',
    '2 succeeded',
  ])

  await flow.intake.retry(flow.found())
  expect(flow.queued().map((run) => run.part)).toEqual([1])

  await flow.play()
  expect(implementRuns(flow).map(({ role, part }) => `${role} ${part?.number ?? ''}`.trim())).toEqual([
    'Builder 1',
    'Builder 2',
    'Builder 1',
    'Builder 3',
    'Integrator',
  ])
})

it('retries a blocked Integrator alone', async () => {
  const flow = await splitImplement(blockingOnce((run) => run.role === 'Integrator'))
  expect(flow.details().workItem).toMatchObject({
    status: 'failed',
    waitReason: 'The Integrator finished blocked. Read its Contribution, then Retry.',
  })

  await flow.intake.retry(flow.found())

  expect(flow.queued().map((run) => run.role)).toEqual(['Integrator'])
})

it("lets a Part's Builder neither ask a Question nor record a pull request", async () => {
  const flow = await splitImplement()
  const [part] = flow.queued()

  await expect(flow.intake.ask(part, 'Which way?')).rejects.toThrow(
    "This Run of the Implement can't ask a Question. Finish `blocked` and say why instead.",
  )
  await expect(flow.intake.finish(part, 'Built.', 'implemented', { pullRequest: 5 })).rejects.toThrow(
    "The fields don't fit the `implemented` outcome",
  )
  await flow.intake.finish(part, 'Built.', 'implemented', {})
  expect(flow.details().workItem.pullRequest).toBeNull()
})

it('cancels every Part under way when the issue closes', async () => {
  const flow = await splitImplement()

  await flow.intake.issueClosed('octo-org/web', 7)

  expect(implementRuns(flow).map(({ part, status }) => `${part?.number} ${status}`)).toEqual([
    '1 cancelled',
    '2 cancelled',
  ])
})

it('keeps the Part branches when Implement runs again, and starts new ones after the Plan runs again', async () => {
  const flow = await splitImplement()
  const branches = () => flow.queued().map((run) => run.branch)
  expect(branches()).toEqual(['loveseat/WEB-1-plan-3-part-1', 'loveseat/WEB-1-plan-3-part-2'])

  await flow.intake.runAgain(flow.found(), 'implement')
  expect(branches()).toEqual(['loveseat/WEB-1-plan-3-part-1', 'loveseat/WEB-1-plan-3-part-2'])

  await flow.intake.runAgain(flow.found(), 'plan')
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')
  const plan = flow
    .details()
    .phaseRuns.filter((phaseRun) => phaseRun.phase === 'plan')
    .at(-1)!
  expect(branches()).toEqual([`loveseat/WEB-1-plan-${plan.id}-part-1`, `loveseat/WEB-1-plan-${plan.id}-part-2`])
  expect(plan.id).not.toBe(3)
})
