import type { Project } from '@loveseat/shared'
import { onSite, sampleAssets as assets } from '../assets'
import type { Kit } from '../kit'
import { planPanel, reviewer, skipped, specDone, triaged } from './common'

const title = 'Show a receipt page after checkout'
const preview = 'https://loveseat-acme-5--acme.preview.example.com/'

const check = (
  title: string,
  steps: string[],
  expected: string,
  screenshot: string | null,
  result: string,
  note = '',
) => ({
  title,
  steps,
  expected,
  screenshot: screenshot && onSite(screenshot),
  result,
  note,
})

const image = (name: string, asset: { url: string; size: number; contentType: string }) => ({ name, ...asset })

const passedOver = 'UI Designer was passed over for QA Tester: at most one Persona applies to a Phase.'

/** Its issue has the labels `persona:ui-designer` and `persona:qa-tester`. Waiting for validation, after a Review loop: Findings, a Validation guide, and a Showcase with several images. */
export const acme5 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 5,
    title,
    body: 'After paying, shoppers land on the order list. Show a receipt page with the lines, the total and the delivery day.',
    phase: 'validate',
    status: 'waiting_validation',
    waitReason: 'Validate the change in its Preview, then Accept it or send it back.',
    track: 'full',
    reviewLoop: 1,
    pullRequest: { number: 48, url: 'https://github.com/acme/storefront/pull/48', merged: false },
    preview: { url: preview, source: 'upload', sha: null, at: new Date(Date.now() - 50 * 60_000).toISOString() },
    createdAgo: 60 * 50,
    updatedAgo: 45,
    phases: [
      triaged(60 * 50, 'full', 'A new page in the checkout flow.'),
      specDone(60 * 49, title, [
        'After paying, the shopper lands on /orders/:id/receipt.',
        'The receipt lists each line, the total and the delivery day.',
        'The receipt reads well on a phone.',
      ]),
      {
        phase: 'plan',
        status: 'done',
        ago: 60 * 46,
        endedAgo: 60 * 45,
        decidedBy: reviewer,
        runs: planPanel(title, [
          'Add the receipt route.',
          'Render `Receipt` from the order.',
          'Redirect after payment.',
        ]),
      },
      {
        phase: 'implement',
        status: 'done',
        ago: 60 * 6,
        endedAgo: 60 * 5,
        persona: 'UI Designer',
        runs: [
          {
            role: 'Builder',
            persona: 'UI Designer',
            minutes: 22,
            contribution: {
              outcome: 'implemented',
              markdown:
                '## Built the receipt page\n\nAdded `/orders/:id/receipt`, the `Receipt` component and the redirect after payment, with tests.',
              fields: { pullRequest: 48 },
            },
          },
        ],
      },
      {
        phase: 'review',
        status: 'done',
        ago: 60 * 5,
        endedAgo: 60 * 4,
        persona: 'QA Tester',
        personaNote: passedOver,
        runs: [
          {
            role: 'Correctness Reviewer',
            step: 'panel',
            minutes: 6,
            contribution: { outcome: 'reviewed', markdown: 'I read the route, the component and their tests.' },
            findings: [
              {
                title: 'The receipt shows another shopper’s order',
                body: 'The route loads the order by id without checking it belongs to the signed-in shopper.',
                severity: 'high',
                file: 'src/orders/receiptRoute.ts',
                line: 14,
                decision: 'fix',
                reason: 'It leaks orders between shoppers.',
              },
            ],
          },
          {
            role: 'Standards Reviewer',
            step: 'panel',
            minutes: 4,
            contribution: { outcome: 'reviewed', markdown: 'The change follows the conventions, with one naming nit.' },
            findings: [
              {
                title: 'Name the component file after the component',
                body: '`receipt.tsx` exports `Receipt`; the convention is `Receipt.tsx`.',
                severity: 'low',
                file: 'src/orders/receipt.tsx',
                decision: 'dismiss',
                reason: 'The file is renamed in the next refactor anyway.',
              },
            ],
          },
          {
            role: 'QA Tester',
            persona: 'QA Tester',
            step: 'panel',
            minutes: 5,
            contribution: {
              outcome: 'reviewed',
              markdown: 'I followed each criterion, then paid twice and with a slow connection.',
            },
            findings: [
              {
                title: 'Reloading while paying shows an empty receipt',
                body: 'Pay, then reload before the redirect: the receipt opens with no lines until the order is stored.',
                severity: 'medium',
                file: 'src/orders/Receipt.tsx',
                line: 31,
                decision: 'dismiss',
                reason: 'The payment page already blocks a reload.',
              },
            ],
          },
          {
            role: 'Lead',
            after: 8,
            minutes: 3,
            contribution: {
              outcome: 'triaged',
              markdown: 'One Finding must be fixed before merging; the other two can wait.',
              fields: {
                decisions: [
                  { finding: 1, decision: 'fix', reason: 'It leaks orders between shoppers.' },
                  { finding: 2, decision: 'dismiss', reason: 'The file is renamed in the next refactor anyway.' },
                  { finding: 3, decision: 'dismiss', reason: 'The payment page already blocks a reload.' },
                ],
              },
            },
          },
        ],
      },
      {
        phase: 'implement',
        status: 'done',
        attempt: 2,
        loop: 1,
        ago: 60 * 4 - 15,
        endedAgo: 60 * 3,
        note: 'Review found 1 Finding to fix.',
        persona: 'UI Designer',
        runs: [
          {
            role: 'Builder',
            persona: 'UI Designer',
            minutes: 12,
            contribution: {
              outcome: 'implemented',
              markdown:
                '## Fixed the Review’s Finding\n\nThe receipt route now answers 404 for an order of another shopper, with a test.',
              fields: { pullRequest: 48 },
            },
          },
        ],
      },
      {
        phase: 'review',
        status: 'done',
        attempt: 2,
        loop: 1,
        ago: 60 * 3,
        endedAgo: 60 * 2,
        persona: 'QA Tester',
        personaNote: passedOver,
        runs: [
          {
            role: 'Correctness Reviewer',
            step: 'panel',
            minutes: 5,
            contribution: { outcome: 'reviewed', markdown: 'The fix holds; nothing new.' },
          },
          {
            role: 'Standards Reviewer',
            step: 'panel',
            minutes: 3,
            contribution: { outcome: 'reviewed', markdown: 'Nothing new.' },
          },
          {
            role: 'QA Tester',
            persona: 'QA Tester',
            step: 'panel',
            minutes: 4,
            contribution: {
              outcome: 'reviewed',
              markdown: 'Another shopper’s receipt now answers 404; nothing else broke.',
            },
          },
          {
            role: 'Lead',
            after: 6,
            minutes: 1,
            contribution: { outcome: 'triaged', markdown: 'No Findings in this loop.', fields: { decisions: [] } },
          },
        ],
      },
      skipped('integrate', 60 * 2 - 5, 'The pull request merges cleanly.'),
      {
        phase: 'showcase',
        status: 'done',
        ago: 60 * 2 - 5,
        endedAgo: 45,
        persona: 'QA Tester',
        personaNote: passedOver,
        runs: [
          {
            role: 'Showcaser',
            persona: 'QA Tester',
            minutes: 14,
            attachments: [
              image('receipt.svg', assets.receipt),
              image('cart.svg', assets.cart),
              image('checkout.svg', assets.checkout),
              image('mobile-cart.svg', assets.mobileCart),
              { name: 'showcase-log.txt', ...assets.showcaseLog },
            ],
            contribution: {
              outcome: 'showcased',
              markdown:
                '## The receipt page in the Preview\n\nPay for a cart and the receipt shows at once. Two checks pass; the phone layout wraps the total.',
              fields: {
                preview,
                checks: [
                  check(
                    'The shopper lands on the receipt',
                    ['Add a product to the cart', 'Pay with the test card'],
                    'The receipt page opens.',
                    assets.receipt.url,
                    'pass',
                  ),
                  check(
                    'The receipt lists lines, total and delivery day',
                    ['Open the receipt of the order just paid'],
                    'Each line, the total and "Arrives by Thursday" show.',
                    assets.checkout.url,
                    'pass',
                  ),
                  check(
                    'The receipt reads well on a phone',
                    ['Open the receipt at 375 px wide'],
                    'Nothing overflows.',
                    assets.mobileCart.url,
                    'fail',
                    'The total wraps under its label.',
                  ),
                  check(
                    'A discount shows on the receipt',
                    ['Pay with the code SPRING10'],
                    'The discount shows as a line.',
                    null,
                    'not_checked',
                    'Discount codes are not built yet (ACME-2).',
                  ),
                ],
              },
            },
          },
        ],
      },
      { phase: 'validate', status: 'waiting_validation', ago: 45, endedAgo: 45 },
    ],
  })
