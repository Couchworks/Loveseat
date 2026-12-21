import type { Kit } from '../kit'
import type { Project } from '@loveseat/shared'
import { planPanel, reviewer, specDone, triaged } from './common'

const title = 'Round each cart line to cents'

/** Running in Implement on the full Track. */
export const acme1 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 1,
    title,
    body: 'A cart with three items at 0.335 shows a total one cent off the receipt. Round each line before summing.',
    phase: 'implement',
    status: 'running',
    track: 'full',
    createdAgo: 60 * 26,
    updatedAgo: 18,
    phases: [
      triaged(60 * 26, 'full', 'Money is involved, so a spec and a plan are worth it.'),
      specDone(60 * 25, title, [
        'Each cart line is rounded to cents before the total sums them.',
        'The cart, checkout and receipt show the same total.',
      ]),
      {
        phase: 'plan',
        status: 'done',
        ago: 60 * 3,
        endedAgo: 25,
        step: 'lead',
        decidedBy: reviewer,
        runs: planPanel(title, [
          'Add `cents()` in `src/money.ts`.',
          'Use it in `totalOf`.',
          'Test the three-line cart from the issue.',
        ]),
      },
      { phase: 'implement', status: 'running', ago: 18, runs: [{ role: 'Builder' }] },
    ],
  })
