import type { SkillsResponse } from '@loveseat/shared'

/** The docs repository has a skill in each root and a folder whose name can't be a label; every other repository has none. */
export const sampleSkills = (repo: string): SkillsResponse =>
  repo === 'acme/docs'
    ? {
        skills: [
          {
            slug: 'changelog-audit',
            name: 'changelog-audit',
            description:
              'Checks CHANGELOG.md against the merged pull requests since the last tag and lists what is missing.',
            path: '.claude/skills/changelog-audit/SKILL.md',
          },
          {
            slug: 'release-notes',
            name: 'Release notes',
            description: 'Writes the release notes for a version from its merged pull requests, grouped by audience.',
            path: '.agents/skills/release-notes/SKILL.md',
          },
        ],
        invalid: [
          {
            path: '.agents/skills/Brand_Voice/SKILL.md',
            problem: "Its folder name can't be a label: use lowercase letters, digits and `-`.",
          },
        ],
        repositoryRead: true,
      }
    : { skills: [], invalid: [], repositoryRead: true }
