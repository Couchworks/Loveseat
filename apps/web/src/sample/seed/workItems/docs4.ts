import type { Project } from '@loveseat/shared'
import type { Kit } from '../kit'
import { skipped } from './common'

const skillReason = 'A skill Work Item runs its skill instead.'

const notes = `## Release notes for 2.4

Written with the \`release-notes\` skill from the 14 pull requests merged since \`v2.3.0\`. The skill changed nothing in the repository, so there is no pull request.

### For readers
- The install guide covers Windows on ARM.
- Every page has a "Copy link" button next to its headings.
- The search finds CLI flags by their short form, like \`-f\`.

### For writers
- \`acme docs check\` flags links to pages that moved.
- Front matter takes \`audience: admin\` to hide a page from the reader sidebar.

### Fixed
- The "Requirements" link in the install guide no longer answers 404 (#12).
- Code blocks keep their scroll position when the theme changes.`

/** A skill run that made no change: Review, Integrate and Showcase skipped, its notes waiting at Validate. */
export const docs4 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 4,
    title: 'Write the release notes for 2.4',
    body: 'Release notes for 2.4, from `v2.3.0` to `main`. Readers first, then writers, then fixes.',
    phase: 'validate',
    status: 'waiting_validation',
    waitReason:
      "Validate the skill's work: Accept ends the Work Item done, or send it back with a note to run the skill again.",
    kind: 'skill',
    track: null,
    createdAgo: 40,
    updatedAgo: 31,
    phases: [
      skipped('triage', 40, skillReason),
      skipped('spec', 40, skillReason),
      skipped('plan', 40, skillReason),
      {
        phase: 'implement',
        status: 'done',
        ago: 40,
        endedAgo: 32,
        skill: 'Release notes',
        runs: [
          {
            role: 'Skill Runner',
            minutes: 8,
            contribution: { outcome: 'implemented', markdown: notes, fields: { pullRequest: null } },
          },
        ],
      },
      skipped('review', 32, 'There is no pull request to review.'),
      skipped('integrate', 32, 'There is no pull request to integrate.'),
      skipped('showcase', 32, 'There is no pull request to show.'),
      { phase: 'validate', status: 'waiting_validation', ago: 31, endedAgo: 31 },
    ],
  })
