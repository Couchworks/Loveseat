import { expect, it } from 'vitest'
import { flowWithFakeExecutor } from '../../tests/fakeExecutor.ts'

const personaFile = (name: string) => `octo-org/web:.loveseat/personas/${name}`

it('uses the Personas of the repository, and the Built-in one where its file is invalid', async () => {
  const flow = flowWithFakeExecutor()
  flow.github.files
    .set(
      personaFile('ui-designer.md'),
      '---\nname: House Designer\nphases: [implement]\n---\nYou know our house style.',
    )
    .set(personaFile('game-designer.md'), '---\nname: Game Designer\nphases: [review]\n---\nYou care about play.')
    .set(personaFile('qa-tester.md'), 'No frontmatter.')
  await flow.label('persona:ui-designer', 'persona:game-designer', 'persona:qa-tester')
  await flow.playRun(flow.queued()[0])

  const [builder] = flow.queued()
  expect(builder).toMatchObject({ role: 'Builder', persona: 'House Designer' })
  expect(builder.prompt).toContain('You bring the eye of a House Designer to this Run. You know our house style.')

  await flow.playRun(builder)
  expect(flow.queued().map((run) => run.role)).toContain('Game Designer')
  expect(flow.details().phaseRuns.at(-1)?.personaNote).toBe(
    'QA Tester was passed over for Game Designer: at most one Persona applies to a Phase.',
  )
})

it("runs a shaped Agent at the Persona's Level", async () => {
  const flow = flowWithFakeExecutor()
  flow.github.mergeableStates.set(1, 'dirty')
  flow.github.files.set(
    personaFile('merger.md'),
    '---\nname: Merger\nphases: [integrate]\nlevel: hard\n---\nYou know both sides.',
  )
  await flow.label('persona:merger')

  await flow.play()

  expect(flow.details().runs.find((run) => run.role === 'Integrator')).toMatchObject({
    persona: 'Merger',
    level: 'hard',
    model: 'opus',
    effort: 'high',
  })
})
