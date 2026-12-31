import type { Project } from '@loveseat/shared'
import { onSite, sampleAssets as assets } from '../assets'
import type { Kit } from '../kit'
import { skipped, smallTrackSkips, triaged } from './common'

const title = 'Light the lantern with the L key'

const file = (name: string, asset: { url: string; size: number; contentType: string }) => ({ name, ...asset })

/**
 * Waiting for validation with captures, not a Preview: two screenshots, a video and a check no capture shows. The
 * Project's attachments are private, but a static Preview has no manager, so its files are plain assets here.
 */
export const lantern1 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 1,
    title,
    body: 'In the dark caves the player should light their lantern with L. The light shrinks as the oil runs out.',
    phase: 'validate',
    status: 'waiting_validation',
    waitReason: 'Validate the change in its captures, then Accept it or send it back.',
    track: 'small',
    pullRequest: { number: 9, url: 'https://github.com/northwind/lantern/pull/9', merged: false },
    createdAgo: 60 * 6,
    updatedAgo: 20,
    phases: [
      triaged(60 * 6, 'small', 'One input and the light that follows it.'),
      ...smallTrackSkips(60 * 6 - 3),
      {
        phase: 'implement',
        status: 'done',
        ago: 60 * 6 - 3,
        endedAgo: 60 * 5,
        runs: [
          {
            role: 'Builder',
            minutes: 25,
            contribution: {
              outcome: 'implemented',
              markdown:
                '## The lantern lights with L\n\nAdded the `light_lantern` action, the oil gauge and the shrinking light, with tests. `capture.sh -- --scene caves --press L` now captures it, as AGENTS.md describes.',
              fields: { pullRequest: 9 },
            },
          },
        ],
      },
      {
        phase: 'review',
        status: 'done',
        ago: 60 * 5,
        endedAgo: 60 * 4,
        runs: [
          {
            role: 'Correctness Reviewer',
            step: 'panel',
            minutes: 5,
            contribution: { outcome: 'reviewed', markdown: 'Nothing to raise.' },
          },
          {
            role: 'Standards Reviewer',
            step: 'panel',
            minutes: 4,
            contribution: { outcome: 'reviewed', markdown: 'Nothing to raise.' },
          },
          {
            role: 'Lead',
            after: 6,
            minutes: 1,
            contribution: { outcome: 'triaged', markdown: 'No Findings.', fields: { decisions: [] } },
          },
        ],
      },
      skipped('integrate', 60 * 4 - 5, 'The pull request merges cleanly.'),
      {
        phase: 'showcase',
        status: 'done',
        ago: 60 * 4 - 5,
        endedAgo: 20,
        runs: [
          {
            role: 'Showcaser',
            minutes: 18,
            attachments: [
              file('lantern-lit.svg', assets.lanternLit),
              file('lantern-low.svg', assets.lanternLow),
              file('lantern-bounce.mp4', assets.lanternBounce),
            ],
            contribution: {
              outcome: 'showcased',
              markdown:
                '## The lantern in captures\n\nI ran `capture.sh -- --scene caves --press L --frames 0,90,600`. The lantern lights and its light shrinks with the oil; no capture shows the pause menu.',
              fields: {
                preview: null,
                checks: [
                  {
                    title: 'The lantern lights when the player presses L',
                    steps: ['Start a game and walk into the caves', 'Press L'],
                    expected: 'A warm light opens around the player and the oil gauge fills.',
                    screenshot: onSite(assets.lanternLit.url),
                    video: onSite(assets.lanternBounce.url),
                    result: 'pass',
                    note: 'Judged from the still at frame 90; the video shows the player walking with it.',
                  },
                  {
                    title: 'The light shrinks as the oil runs out',
                    steps: ['Keep the lantern lit for a minute'],
                    expected: 'The light gets smaller and the gauge turns red.',
                    screenshot: onSite(assets.lanternLow.url),
                    video: null,
                    result: 'pass',
                    note: '',
                  },
                  {
                    title: 'The pause menu shows the oil left',
                    steps: ['Press Esc with the lantern lit'],
                    expected: 'The pause menu shows the oil gauge.',
                    screenshot: null,
                    video: null,
                    result: 'not_checked',
                    note: 'No capture shows the pause menu: the command has no argument for it.',
                  },
                ],
              },
            },
          },
        ],
      },
      { phase: 'validate', status: 'waiting_validation', ago: 20, endedAgo: 20 },
    ],
  })
