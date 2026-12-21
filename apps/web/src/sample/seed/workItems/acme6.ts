import type { Project } from '@loveseat/shared'
import type { Kit } from '../kit'
import { smallTrackSkips, triaged } from './common'

const signedOut =
  'Runner Codex (ChatGPT) is signed out; sign it in with `docker run -it --rm -v loveseat-codex-9f8e7d6c:/codex loveseat-worker-codex codex login --device-auth`, then Retry.'

/** Failed in Review: its Runner is signed out. */
export const acme6 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 6,
    title: 'Fix the cart badge count after removing an item',
    body: 'The badge in the header still counts an item after it is removed from the cart.',
    phase: 'review',
    status: 'failed',
    waitReason: signedOut,
    track: 'small',
    pullRequest: { number: 51, url: 'https://github.com/acme/storefront/pull/51', merged: false },
    createdAgo: 60 * 3,
    updatedAgo: 35,
    phases: [
      triaged(60 * 3, 'small', 'A one-line fix with a clear cause.'),
      ...smallTrackSkips(60 * 3 - 3),
      {
        phase: 'implement',
        status: 'done',
        ago: 60 * 3 - 3,
        endedAgo: 60 * 2,
        runs: [
          {
            role: 'Builder',
            minutes: 9,
            contribution: {
              outcome: 'implemented',
              markdown: 'The badge now reads the count from the cart store, not from a copy.',
              fields: { pullRequest: 51 },
            },
          },
        ],
      },
      {
        phase: 'review',
        status: 'failed',
        ago: 40,
        endedAgo: 35,
        runs: [
          { role: 'Correctness Reviewer', step: 'panel', status: 'failed', minutes: 1, error: signedOut },
          { role: 'Standards Reviewer', step: 'panel', status: 'cancelled', minutes: 1 },
        ],
      },
    ],
  })
