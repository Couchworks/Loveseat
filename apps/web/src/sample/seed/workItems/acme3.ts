import type { Kit } from '../kit'
import type { Project } from '@loveseat/shared'
import { planPanel, specDone, triaged } from './common'

const title = 'Show delivery estimates on the product page'

/** Waiting for a User to approve its Plan, with the Panel's plans. */
export const acme3 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 3,
    title,
    body: 'Shoppers ask when an order arrives. Show "Arrives by Thursday" on each product page, from the shipping API.',
    phase: 'plan',
    status: 'waiting_gate',
    waitReason: 'Approve the plan, or send it back with a note.',
    track: 'full',
    createdAgo: 60 * 30,
    updatedAgo: 60 * 2,
    phases: [
      triaged(60 * 30, 'full', 'It calls a new API and changes a busy page.'),
      specDone(60 * 29, title, [
        'Each product page shows the estimated delivery day under the price.',
        'When the shipping API fails, the line is left out and the page still loads.',
      ]),
      {
        phase: 'plan',
        status: 'waiting_gate',
        ago: 60 * 2 + 20,
        endedAgo: 60 * 2,
        runs: planPanel(title, [
          'Add `deliveryEstimate(sku)` to the shipping client, cached for an hour.',
          'Render it in `ProductPrice` behind a Suspense boundary.',
          'Test the failure path with a mocked client.',
          'Add the line to the product page screenshot test.',
        ]),
      },
    ],
  })
