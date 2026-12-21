import type { Project } from '@loveseat/shared'
import { onSite, sampleAssets } from '../assets'
import type { Kit } from '../kit'
import { reviewer, skipped, smallTrackSkips, triaged } from './common'

const preview = 'https://docs-pr-12.acme-docs.example.com/'

/** Done on the small Track: merged, with a CI Preview. */
export const docs1 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 1,
    title: 'Fix the broken link in the install guide',
    body: 'The "Requirements" link in the install guide answers 404.',
    phase: 'validate',
    status: 'done',
    track: 'small',
    pullRequest: { number: 12, url: 'https://github.com/acme/docs/pull/12', merged: true },
    preview: {
      url: preview,
      source: 'ci',
      sha: '4f1c2e9a7b3d5c6e8f0a1b2c3d4e5f6a7b8c9d0e',
      at: new Date(Date.now() - 60 * 70_000).toISOString(),
    },
    createdAgo: 60 * 24 * 3,
    updatedAgo: 60 * 24 * 2,
    phases: [
      triaged(60 * 24 * 3, 'small', 'One link to fix.'),
      ...smallTrackSkips(60 * 24 * 3 - 3),
      {
        phase: 'implement',
        status: 'done',
        ago: 60 * 24 * 3 - 3,
        runs: [
          {
            role: 'Builder',
            minutes: 3,
            contribution: {
              outcome: 'implemented',
              markdown: 'Pointed the link at `/install#requirements`.',
              fields: { pullRequest: 12 },
            },
          },
        ],
      },
      {
        phase: 'review',
        status: 'done',
        ago: 60 * 24 * 3 - 15,
        runs: [
          {
            role: 'Correctness Reviewer',
            step: 'panel',
            minutes: 2,
            contribution: { outcome: 'reviewed', markdown: 'Nothing to raise.' },
          },
          {
            role: 'Standards Reviewer',
            step: 'panel',
            minutes: 2,
            contribution: { outcome: 'reviewed', markdown: 'Nothing to raise.' },
          },
          {
            role: 'Lead',
            after: 3,
            minutes: 1,
            contribution: { outcome: 'triaged', markdown: 'No Findings.', fields: { decisions: [] } },
          },
        ],
      },
      skipped('integrate', 60 * 24 * 3 - 25, 'The pull request merges cleanly.'),
      {
        phase: 'showcase',
        status: 'done',
        ago: 60 * 24 * 3 - 25,
        runs: [
          {
            role: 'Showcaser',
            minutes: 4,
            contribution: {
              outcome: 'showcased',
              markdown: 'The link in the CI Preview opens the requirements section.',
              fields: {
                preview,
                checks: [
                  {
                    title: 'The requirements link works',
                    steps: ['Open /install', 'Click "Requirements"'],
                    expected: 'The requirements section opens.',
                    screenshot: onSite(sampleAssets.discount.url),
                    result: 'pass',
                    note: '',
                  },
                ],
              },
            },
          },
        ],
      },
      { phase: 'validate', status: 'done', ago: 60 * 24 * 3 - 30, endedAgo: 60 * 24 * 2, decidedBy: reviewer },
    ],
  })
