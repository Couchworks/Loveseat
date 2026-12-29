import { expect, it } from 'vitest'
import type { ProjectRow } from '../db/schema.ts'
import { fakeGitHub } from '../github/fake.ts'
import { skillCatalogue } from './catalogue.ts'

const project = { installationId: 1, repo: 'octo-org/web' } as ProjectRow
const skillFile = (name: string) => `---\nname: ${name}\ndescription: Does ${name}.\n---\nSteps.`

it('lists both roots, the first winning a slug even when invalid, and the folders that are no skill', async () => {
  const github = fakeGitHub()
  github.files
    .set('octo-org/web:.agents/skills/release-notes/SKILL.md', skillFile('Release notes'))
    .set('octo-org/web:.agents/skills/release-notes/scripts/collect.sh', 'echo')
    .set('octo-org/web:.claude/skills/release-notes/SKILL.md', skillFile('Shadowed notes'))
    .set('octo-org/web:.claude/skills/audit/SKILL.md', skillFile('Audit'))
    .set('octo-org/web:.agents/skills/broken/SKILL.md', 'No frontmatter.')
    .set('octo-org/web:.claude/skills/broken/SKILL.md', skillFile('Shadowed broken'))
    .set('octo-org/web:.claude/skills/Brand_Voice/SKILL.md', skillFile('Brand voice'))
    .set('octo-org/web:.claude/skills/helpers/notes.md', 'Not a skill.')

  const { skills, invalid, repositoryRead } = await skillCatalogue(github.client, project)

  expect(repositoryRead).toBe(true)
  expect(skills).toEqual([
    { slug: 'audit', name: 'Audit', description: 'Does Audit.', path: '.claude/skills/audit/SKILL.md' },
    {
      slug: 'release-notes',
      name: 'Release notes',
      description: 'Does Release notes.',
      path: '.agents/skills/release-notes/SKILL.md',
    },
  ])
  expect(invalid.map(({ path }) => path)).toEqual(['.agents/skills/broken/SKILL.md', '.claude/skills/Brand_Voice'])
  expect(invalid[1].problem).toMatch(/folder name can't be a label/)
})

it('lists nothing, as read, when the repository has no skill folders', async () => {
  expect(await skillCatalogue(fakeGitHub().client, project)).toEqual({ skills: [], invalid: [], repositoryRead: true })
})

it('lists nothing, as unread, when GitHub fails or there is no GitHub App', async () => {
  const github = fakeGitHub()
  github.files.set('octo-org/web:.agents/skills/release-notes/SKILL.md', new Error('GitHub is down.'))
  const unread = { skills: [], invalid: [], repositoryRead: false }

  expect(await skillCatalogue(github.client, project)).toEqual(unread)
  expect(await skillCatalogue(null, project)).toEqual(unread)
})
