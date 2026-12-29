import { expect, it } from 'vitest'
import { skillFileSchema, skillSlugs } from './skill.ts'

it('takes the slugs of skill: labels, whatever their case, each once', () => {
  expect(
    skillSlugs(['loveseat', 'Skill:Release-Notes', 'skill:release-notes', 'persona:qa-tester', 'skill:audit']),
  ).toEqual(['audit', 'release-notes'])
})

it("accepts a SKILL.md's other frontmatter keys but needs its name and description", () => {
  const frontmatter = { name: 'Release notes', description: 'Writes them.', 'allowed-tools': 'Bash', license: 'MIT' }

  expect(skillFileSchema.safeParse(frontmatter).success).toBe(true)
  expect(skillFileSchema.safeParse({ ...frontmatter, name: ' ' }).success).toBe(false)
  expect(skillFileSchema.safeParse({ name: 'Release notes' }).success).toBe(false)
})
