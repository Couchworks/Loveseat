import { expect, it } from 'vitest'
import { builtInPersonas } from './builtIns.ts'
import { personaFileSchema, personaSchema } from './persona.ts'

it('ships Personas that follow the rules a repository file must', () => {
  for (const persona of builtInPersonas) {
    const { slug, name, phases, level, sections } = persona
    expect(personaSchema.safeParse(persona).success, slug).toBe(true)
    expect(personaFileSchema.safeParse({ name, phases, level: level ?? undefined }).success, slug).toBe(true)
    expect(Object.keys(sections).sort(), slug).toEqual([...phases].sort())
  }
  expect(new Set(builtInPersonas.map(({ slug }) => slug)).size).toBe(builtInPersonas.length)
  expect(new Set(builtInPersonas.map(({ name }) => name)).size).toBe(builtInPersonas.length)
})
