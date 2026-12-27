import { builtInPersonas } from '@loveseat/shared'
import { expect, it, vi } from 'vitest'
import { flowWithFakeExecutor } from '../../tests/fakeExecutor.ts'
import { findRunRow, updateRun } from '../runs/store.ts'

const personaCalled = (slug: string) => builtInPersonas.find((persona) => persona.slug === slug)!

type Flow = ReturnType<typeof flowWithFakeExecutor>

const personasOf = (flow: Flow) => flow.details().phaseRuns.map(({ phase, persona }) => `${phase} ${persona ?? '-'}`)

const reportOf = (flow: Flow) =>
  flow.github.comments.find((comment) => comment.body.startsWith('### Loveseat · WEB-1'))!.body

async function failRun(flow: Flow, runId: number) {
  updateRun(flow.db, runId, { status: 'failed', error: 'It crashed.' })
  await flow.intake.hooks.ended(runId)
}

it('leaves the Flow as it is without a persona: label, and asks GitHub for no Personas', async () => {
  const flow = flowWithFakeExecutor()
  const read = vi.spyOn(flow.github.client, 'defaultBranchFolder')
  await flow.label('ui', 'security')

  await flow.play()

  expect(flow.details().workItem.status).toBe('waiting_validation')
  expect(read).not.toHaveBeenCalled()
  expect(flow.details().phaseRuns.every(({ persona, personaNote }) => !persona && !personaNote)).toBe(true)
  expect(flow.details().runs.every(({ persona, prompt }) => !persona && !prompt.includes('expertise'))).toBe(true)
  expect(reportOf(flow)).not.toContain('Persona')
})

it("shapes the Builder with the Persona's instructions, in its brief and in read_work_item", async () => {
  const flow = flowWithFakeExecutor()
  await flow.label('persona:ui-designer')
  await flow.playRun(flow.queued()[0])
  const { instructions, sections } = personaCalled('ui-designer')
  const expertise = `## Your expertise\n\nYou bring the eye of a UI Designer to this Run. ${instructions}\n\n${sections.implement}\n\n## The Implement`

  const [builder] = flow.queued()
  updateRun(flow.db, builder.id, { status: 'running' })
  const workItem = await flow.intake.readWorkItem(findRunRow(flow.db, builder.id)!)

  expect(builder).toMatchObject({ role: 'Builder', persona: 'UI Designer', level: 'hard' })
  expect(builder.prompt).toContain(expertise)
  expect(workItem).toContain(expertise)
  expect(workItem).toContain('**Role:** Builder · **Persona:** UI Designer · **Review loop:**')
})

it('joins the Review as a third Reviewer, whose Findings the Lead triages', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label('persona:qa-tester')

  const roles = await flow.play()

  expect(roles.slice(0, 6)).toEqual([
    'Triager',
    'Builder',
    'Correctness Reviewer',
    'Standards Reviewer',
    'QA Tester',
    'Lead',
  ])
  expect(flow.details().findings.filter(({ raisedBy }) => raisedBy === 'QA Tester')).toMatchObject([
    { loop: 0, decision: 'fix' },
    { loop: 1, decision: 'dismiss' },
  ])
  expect(reportOf(flow)).toContain('| Review · QA Tester | ✅ done')
})

it('says once in the Report which Personas were passed over and which labels name none', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label('persona:ux-engineer', 'persona:ui-designer', 'persona:wizard`')

  await flow.play()

  const report = reportOf(flow)
  expect(report).toContain('| Implement · UI Designer |')
  expect(report).toContain(`**Personas**

- Implement, Review: UX Engineer was passed over for UI Designer: at most one Persona applies to a Phase.
- Implement, Review: The label \`persona:wizard'\` names no Persona, so it was ignored.`)
})

it('keeps the Persona on Retry after its label is gone, and resolves it afresh on Run again', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label('persona:ui-designer')
  await flow.playRun(flow.queued()[0])
  flow.intake.issueUnlabeled('octo-org/web', 'persona:ui-designer', 7)
  await failRun(flow, flow.queued()[0].id)

  await flow.intake.retry(flow.found())
  expect(flow.queued()).toMatchObject([{ role: 'Builder', persona: 'UI Designer' }])

  await flow.intake.runAgain(flow.found(), 'implement')
  expect(flow.queued()).toMatchObject([{ role: 'Builder', persona: null }])
})

it('uses a label added after the Work Item was created in the Phases that start afterwards', async () => {
  const flow = flowWithFakeExecutor()
  await flow.label()
  await flow.playRun(flow.queued()[0])
  await flow.intake.issueLabeled('octo-org/web', 'persona:ui-designer', { number: 7, title: 'Add a dark mode' })

  await flow.play()

  expect(
    personasOf(flow)
      .filter((one) => /^(implement|review)/.test(one))
      .slice(0, 2),
  ).toEqual(['implement -', 'review UI Designer'])
})

it("shapes every Part's Builder of a split Implement, and not its Integrator", async () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_TRACK: 'full', LOVESEAT_STUB_PARTS: '2' })
  await flow.label('persona:ui-designer')
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')
  await flow.play()

  const implement = flow.details().phaseRuns.find(({ phase }) => phase === 'implement')!
  const runs = flow.details().runs.filter(({ phaseRunId }) => phaseRunId === implement.id)
  expect(runs.reverse().map(({ role, persona }) => [role, persona])).toEqual([
    ['Builder', 'UI Designer'],
    ['Builder', 'UI Designer'],
    ['Integrator', null],
  ])
})

it('runs with the Built-in Personas when GitHub is down, and says so', async () => {
  const flow = flowWithFakeExecutor()
  flow.github.files.set('octo-org/web:.loveseat/personas/ui-designer.md', new Error('GitHub is down.'))
  await flow.label('persona:ui-designer')

  await flow.play()

  expect(personasOf(flow)).toContain('implement UI Designer')
  expect(reportOf(flow)).toContain(
    "- Implement, Review: GitHub couldn't be read, so only the Built-in Personas could be used.",
  )
})

it('waits at most 10 seconds for GitHub', async () => {
  vi.useFakeTimers()
  try {
    const flow = flowWithFakeExecutor()
    flow.github.client.defaultBranchFolder = () => new Promise(() => {})
    await flow.label('persona:ui-designer')
    const played = flow.playRun(flow.queued()[0])

    await vi.advanceTimersByTimeAsync(9_900)
    expect(flow.queued()).toEqual([])
    await vi.advanceTimersByTimeAsync(100)
    await played

    expect(flow.queued()).toMatchObject([{ role: 'Builder', persona: 'UI Designer' }])
  } finally {
    vi.useRealTimers()
  }
})
