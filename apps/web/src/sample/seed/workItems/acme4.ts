import type { Kit } from '../kit'
import type { Project } from '@loveseat/shared'
import { triaged } from './common'

/** Waiting on an open Question, with one answered before it. */
export const acme4 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 4,
    title: 'Let shoppers save their cart for later',
    body: 'Shoppers lose their cart when they switch devices. Let them save it and pick it up later.',
    phase: 'spec',
    status: 'waiting_question',
    waitReason: 'Answer the open Question.',
    track: 'full',
    createdAgo: 60 * 8,
    updatedAgo: 40,
    phases: [
      triaged(60 * 8, 'full', 'Saving carts needs storage and sign-in decisions.'),
      {
        phase: 'spec',
        status: 'waiting_question',
        ago: 60 * 8 - 5,
        runs: [
          {
            role: 'Lead',
            minutes: 4,
            question: {
              text: 'Should a saved cart need a signed-in shopper, or also work for guests through a link?',
              answer: 'Signed-in shoppers only, for now.',
              answeredAgo: 60 * 2,
            },
          },
          {
            role: 'Lead',
            after: 60 * 6 - 5,
            minutes: 5,
            question: {
              text: 'How long should a saved cart last? I would keep it **30 days**, as the wishlist does, and drop items that sold out.',
            },
          },
        ],
      },
    ],
  })
