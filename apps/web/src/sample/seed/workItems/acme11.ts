import type { Project } from '@loveseat/shared'
import type { Kit } from '../kit'
import { smallTrackSkips, triaged } from './common'

const branch = 'loveseat/ACME-11'

// Worded as the manager's exact-copy check words it.
const leaked = [
  `2 private files of \`ACME\` are in the history of \`${branch}\` on GitHub:`,
  '',
  '- `art/hero.png`, in commit `a1b2c3d` at `public/images/hero.png`',
  '- `art/hero@2x.png`, in commit `a1b2c3d` at `public/images/hero@2x.png`',
  '',
  `The branch \`${branch}\` is already on GitHub with these files in its history. Delete the branch on GitHub (and any pull request from it); rewriting the history locally is not enough. Then send the Work Item back to Implement or use Run again on Implement; its Builder opens a new pull request.`,
].join('\n')

/** Failed in Implement: its Builder committed two of the Project's private files, and the exact-copy check caught them. */
export const acme11 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 11,
    title: 'Use the new hero art on the home page',
    body: 'The new hero pictures are in the private files, under `art/`. Show them on the home page.',
    phase: 'implement',
    status: 'failed',
    waitReason: leaked,
    track: 'small',
    pullRequest: { number: 61, url: 'https://github.com/acme/storefront/pull/61', merged: false },
    createdAgo: 90,
    updatedAgo: 12,
    phases: [
      triaged(90, 'small', 'One picture swap on the home page.'),
      ...smallTrackSkips(88),
      {
        phase: 'implement',
        status: 'failed',
        ago: 88,
        endedAgo: 12,
        runs: [
          {
            role: 'Builder',
            minutes: 70,
            contribution: {
              outcome: 'implemented',
              markdown: 'Copied the hero art from `/files/art` into `public/images` and pointed the home page at it.',
              fields: { pullRequest: 61 },
            },
          },
        ],
      },
    ],
  })
