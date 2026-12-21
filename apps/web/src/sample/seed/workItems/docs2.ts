import type { Project } from '@loveseat/shared'
import type { Kit } from '../kit'
import { triaged } from './common'

/** Closed: its issue was closed while its Spec ran. */
export const docs2 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 2,
    title: 'Translate the docs into French',
    body: 'Half of our users read French. Translate the getting-started pages.',
    phase: 'spec',
    status: 'closed',
    track: 'full',
    createdAgo: 60 * 24 * 6,
    updatedAgo: 60 * 24 * 5,
    phases: [
      triaged(60 * 24 * 6, 'full', 'A translation needs a glossary and a review process.'),
      {
        phase: 'spec',
        status: 'stopped',
        ago: 60 * 24 * 6 - 5,
        endedAgo: 60 * 24 * 5,
        runs: [{ role: 'Lead', status: 'cancelled', minutes: 3 }],
      },
    ],
  })
