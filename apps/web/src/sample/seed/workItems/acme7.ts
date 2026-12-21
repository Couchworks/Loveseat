import type { PlannedPart, Project } from '@loveseat/shared'
import type { Kit } from '../kit'
import { planPanel, reviewer, specDone, triaged } from './common'

const title = 'Let shoppers pay with a saved card'

const parts: PlannedPart[] = [
  {
    number: 1,
    title: 'Saved card schema',
    scope: 'The `saved_cards` table, its migration and the `SavedCard` type in `src/payments/cards.ts`.',
    dependsOn: [],
  },
  {
    number: 2,
    title: 'Checkout API',
    scope: '`POST /api/checkout/saved-card`, charging a saved card through the payment provider, with its tests.',
    dependsOn: [],
  },
  {
    number: 3,
    title: 'Checkout page',
    scope: 'The saved cards list on `/checkout`, paying with the chosen card through the new route.',
    dependsOn: [1, 2],
  },
]

const steps = [
  'Add the `saved_cards` table and the `SavedCard` type.',
  'Add the checkout route that charges a saved card.',
  'List saved cards on the checkout page and pay with the chosen one.',
]

const plan = planPanel(title, steps)
const synthesis = plan.at(-1)!
const fields = { parts: parts.map(({ title, scope, dependsOn }) => ({ title, scope, dependsOn })) }

const partOf = (number: number) => ({ number, title: parts[number - 1].title })

/** Running in Implement, split into 3 Parts: Part 1 done, Part 2 running, Part 3 waiting for Part 2. */
export const acme7 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 7,
    title,
    body: 'Returning shoppers type their card on every order. Let them keep a card and pay with it in one click.',
    phase: 'implement',
    status: 'running',
    track: 'full',
    createdAgo: 60 * 30,
    updatedAgo: 6,
    phases: [
      triaged(60 * 30, 'full', 'It touches payments, the database and the checkout page.'),
      specDone(60 * 29, title, [
        'A shopper can save a card at checkout.',
        'A shopper can pay with a saved card without typing it again.',
      ]),
      {
        phase: 'plan',
        status: 'done',
        ago: 60 * 4,
        endedAgo: 50,
        step: 'lead',
        decidedBy: reviewer,
        runs: [...plan.slice(0, -1), { ...synthesis, contribution: { ...synthesis.contribution, fields } }],
      },
      {
        phase: 'implement',
        status: 'running',
        ago: 40,
        step: 'panel',
        parts,
        runs: [
          {
            role: 'Builder',
            step: 'panel',
            part: partOf(1),
            status: 'succeeded',
            minutes: 14,
            contribution: {
              outcome: 'implemented',
              markdown:
                '## Part 1: Saved card schema\n\nAdded the `saved_cards` table with migration `0012_saved_cards.sql` and the `SavedCard` type. The tests for the type pass.\n\n**For the Integrator:** only `src/payments/cards.ts` and the migration changed.',
            },
          },
          { role: 'Builder', step: 'panel', part: partOf(2), status: 'running' },
        ],
      },
    ],
  })
