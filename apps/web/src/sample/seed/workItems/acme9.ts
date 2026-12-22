import type { Project } from '@loveseat/shared'
import type { Kit } from '../kit'
import { skipped, smallTrackSkips, triaged } from './common'

/** Failed in Showcase: the Builder forgot `.loveseat/preview.json`, so a User can send it back to Implement. */
export const acme9 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 9,
    title: 'Add a Preview build of the storefront',
    body: 'Showcase should build the storefront with its sample catalogue, so every change gets a Preview.',
    phase: 'showcase',
    status: 'failed',
    waitReason: 'The Showcaser finished blocked. Read its Contribution, then Retry.',
    track: 'small',
    pullRequest: { number: 58, url: 'https://github.com/acme/storefront/pull/58', merged: false },
    createdAgo: 60 * 4,
    updatedAgo: 20,
    phases: [
      triaged(60 * 4, 'small', 'A build script and its sample data.'),
      ...smallTrackSkips(60 * 4 - 3),
      {
        phase: 'implement',
        status: 'done',
        ago: 60 * 4 - 3,
        endedAgo: 60 * 3,
        runs: [
          {
            role: 'Builder',
            minutes: 18,
            contribution: {
              outcome: 'implemented',
              markdown:
                'Added `pnpm build:preview`, which builds the storefront with a sample catalogue into `dist-preview`.',
              fields: { pullRequest: 58 },
            },
          },
        ],
      },
      {
        phase: 'review',
        status: 'done',
        ago: 60 * 3,
        endedAgo: 60 * 2,
        runs: [
          {
            role: 'Correctness Reviewer',
            step: 'panel',
            minutes: 5,
            contribution: { outcome: 'reviewed', markdown: 'The build script works; nothing to fix.' },
          },
          {
            role: 'Standards Reviewer',
            step: 'panel',
            minutes: 3,
            contribution: { outcome: 'reviewed', markdown: 'Nothing to fix.' },
          },
          {
            role: 'Lead',
            after: 6,
            minutes: 1,
            contribution: { outcome: 'triaged', markdown: 'No Findings.', fields: { decisions: [] } },
          },
        ],
      },
      skipped('integrate', 60 * 2 - 5, 'The pull request merges cleanly.'),
      {
        phase: 'showcase',
        status: 'failed',
        ago: 40,
        endedAgo: 20,
        runs: [
          {
            role: 'Showcaser',
            minutes: 12,
            contribution: {
              outcome: 'blocked',
              markdown:
                'The branch has `pnpm build:preview` but no `.loveseat/preview.json` declaring it, so there is no Preview build to run and nothing to showcase.\n\nThe Builder should add `.loveseat/preview.json` with `build: "pnpm build:preview"` and `dir: "dist-preview"`.',
            },
          },
        ],
      },
    ],
  })
