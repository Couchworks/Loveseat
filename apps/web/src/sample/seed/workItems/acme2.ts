import type { Kit } from '../kit'
import type { Project } from '@loveseat/shared'
import { specOf, triaged } from './common'

const title = 'Add a discount code field to checkout'

/** Waiting for a User to approve its Spec. */
export const acme2 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 2,
    title,
    body: 'Marketing hands out codes like `SPRING10`. Shoppers should enter one at checkout and see the discount.',
    phase: 'spec',
    status: 'waiting_gate',
    waitReason: 'Approve the spec, or send it back with a note.',
    track: 'full',
    createdAgo: 60 * 5,
    updatedAgo: 60 * 4,
    phases: [
      triaged(60 * 5, 'full', 'A new field touches checkout, pricing and the receipt.'),
      {
        phase: 'spec',
        status: 'waiting_gate',
        ago: 60 * 5 - 5,
        endedAgo: 60 * 4,
        runs: [
          {
            role: 'Lead',
            minutes: 8,
            contribution: {
              outcome: 'specified',
              markdown: specOf(title, [
                'Checkout has a "Discount code" field under the order summary.',
                'A valid code shows its discount as a line and lowers the total.',
                'An unknown or expired code says so under the field, and the total stays.',
              ]),
            },
          },
        ],
      },
    ],
  })
