import { builtInPersonas } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { mergePersonas } from './mergePersonas.ts'

const file = (name: string, frontmatter: string, body = 'You care.') => ({
  name,
  text: `---\n${frontmatter}\n---\n\n${body}\n`,
})

const personaCalled = (slug: string, { personas }: ReturnType<typeof mergePersonas>) =>
  personas.find((persona) => persona.slug === slug)

it('puts the repository Personas on top of the Built-in ones', () => {
  const merged = mergePersonas([
    file(
      'game-designer.md',
      'name: Game Designer\nphases: [plan, review]\nlevel: hard',
      'You care about play.\n\n### Rules\n\nNo grind.\n\n## Review\n\nRaise what is dull.',
    ),
    file('ui-designer.md', 'name: Our UI Designer\nphases: [implement]'),
  ])

  expect(merged.invalid).toEqual([])
  expect(merged.personas).toHaveLength(builtInPersonas.length + 1)
  expect(personaCalled('game-designer', merged)).toEqual({
    slug: 'game-designer',
    name: 'Game Designer',
    phases: ['plan', 'review'],
    level: 'hard',
    instructions: 'You care about play.\n\n### Rules\n\nNo grind.',
    sections: { review: 'Raise what is dull.' },
  })
  expect(personaCalled('ui-designer', merged)).toMatchObject({ name: 'Our UI Designer', level: null, sections: {} })
})

it('takes no `## ` line inside fenced code for a section', () => {
  const example = '````md\n## Example\n```\n## Still the example\n````'
  const merged = mergePersonas([
    file('writer.md', 'name: Writer\nphases: [review]', `Write like this:\n\n${example}\n\n## Review\n\n${example}`),
  ])

  expect(merged.invalid).toEqual([])
  expect(personaCalled('writer', merged)).toMatchObject({
    instructions: `Write like this:\n\n${example}`,
    sections: { review: example },
  })
})

it.each([
  ['Bad_Slug.md', file('', 'name: A\nphases: [review]').text, 'Use lowercase letters, digits and - in the file name'],
  ['binary.md', null, "It isn't a text file"],
  ['big.md', file('', 'name: Big\nphases: [review]', 'x'.repeat(8192)).text, 'It is larger than 8 KB'],
  ['bare.md', 'You care.', 'It has no frontmatter between two --- lines at its top'],
  ['yaml.md', file('', 'name: [').text, "Its frontmatter isn't valid YAML"],
  ['nameless.md', file('', 'phases: [review]').text, 'name: '],
  ['phase.md', file('', 'name: A\nphases: [triage]').text, 'phases.0: '],
  ['typo.md', file('', 'name: A\nphases: [review]\nlevels: hard').text, 'levels'],
  ['agent.md', file('', 'name: builder\nphases: [review]').text, 'An Agent of the Flow already has this name'],
  [
    'section.md',
    file('', 'name: A\nphases: [review]', '## Plan\n\nX').text,
    'Its section "Plan" isn\'t one of the Phases',
  ],
  ['ux.md', file('', 'name: UX engineer\nphases: [review]').text, 'Another Persona is already called UX engineer'],
])('leaves out %s and says why', (name, text, problem) => {
  const merged = mergePersonas([{ name, text }])

  expect(merged.invalid).toEqual([{ file: name, problem: expect.stringContaining(problem) }])
  expect(merged.personas).toEqual([...builtInPersonas])
})

it('keeps the Built-in Persona whose replacement is invalid, and the first of two files with one name', () => {
  const merged = mergePersonas([
    file('b.md', 'name: Twin\nphases: [review]'),
    file('ui-designer.md', 'name: UI Designer\nphases: [nowhere]'),
    file('a.md', 'name: Twin\nphases: [review]'),
  ])

  expect(personaCalled('ui-designer', merged)).toEqual(
    personaCalled('ui-designer', { ...merged, personas: builtInPersonas }),
  )
  expect(personaCalled('a', merged)).toBeDefined()
  expect(merged.invalid.map((one) => one.file)).toEqual(['b.md', 'ui-designer.md'])
})
