import { expect, it } from 'vitest'
import { parseSkill } from './parseSkill.ts'

const path = '.agents/skills/release-notes/SKILL.md'
const parse = (text: string) => () => parseSkill('release-notes', path, text)

it('reads the name and description of a SKILL.md, whatever else it holds', () => {
  const text =
    '---\nname: Release notes\ndescription: Writes the release notes.\nallowed-tools: Bash\n---\n\nRead the log.\n'

  expect(parseSkill('release-notes', path, text)).toEqual({
    slug: 'release-notes',
    name: 'Release notes',
    description: 'Writes the release notes.',
    path,
  })
})

it('says why a SKILL.md is no skill', () => {
  expect(parse('Read the log.')).toThrow('It has no frontmatter between two --- lines at its top')
  expect(parse('---\nname: [Release\n---\n')).toThrow("Its frontmatter isn't valid YAML")
  expect(parse('---\nname: Release notes\n---\n')).toThrow('description')
})
