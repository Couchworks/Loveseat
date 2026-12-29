import type { PhaseKey } from '@loveseat/shared'
import type { PhaseSpec } from '../kit'

export const reviewer = 'sam-sample'

export const triaged = (ago: number, track: 'small' | 'full', why: string): PhaseSpec => ({
  phase: 'triage',
  status: 'done',
  ago,
  endedAgo: ago - 2,
  runs: [
    {
      role: 'Triager',
      minutes: 2,
      contribution: { outcome: 'triaged', markdown: `## Triage\n\n**Track: ${track}.** ${why}`, fields: { track } },
    },
  ],
})

export const skipped = (
  phase: Exclude<PhaseKey, 'implement' | 'validate'>,
  ago: number,
  reason: string,
): PhaseSpec => ({
  phase,
  status: 'skipped',
  ago,
  endedAgo: ago,
  skippedReason: reason,
})

export const smallTrackSkips = (ago: number) => [
  skipped('spec', ago, 'The small Track skips the Spec.'),
  skipped('plan', ago, 'The small Track skips the Plan.'),
]

export const specDone = (ago: number, title: string, criteria: string[]): PhaseSpec => ({
  phase: 'spec',
  status: 'done',
  ago,
  endedAgo: ago - 30,
  decidedBy: reviewer,
  runs: [{ role: 'Lead', minutes: 6, contribution: { outcome: 'specified', markdown: specOf(title, criteria) } }],
})

export const specOf = (title: string, criteria: string[]) =>
  `## Spec: ${title}\n\n**Summary.** What changes for shoppers, and what stays as it is.\n\n### Acceptance criteria\n\n${criteria.map((criterion, at) => `${at + 1}. ${criterion}`).join('\n')}\n\n### Out of scope\n\n- Anything the payment provider does.`

const planners = ['Simplest Planner', 'Robust Planner', 'Experience Planner'] as const

export const planOf = (title: string, steps: string[], by = 'Lead') =>
  `## Plan${by === 'Lead' ? '' : ` (${by})`}: ${title}\n\n**Summary.** ${steps.length} steps, each leaving the tests green.\n\n${steps.map((step, at) => `${at + 1}. ${step}`).join('\n')}\n\n| Risk | Cover |\n| --- | --- |\n| Rounding differs from the payment provider | A test per currency |`

export const planPanel = (title: string, steps: string[]) => [
  ...planners.map((role, at) => ({
    role,
    step: 'panel' as const,
    after: at,
    minutes: 5 + at,
    contribution: { outcome: 'planned', markdown: planOf(title, steps.slice(0, steps.length - at), role) },
  })),
  {
    role: 'Lead',
    after: 9,
    minutes: 7,
    contribution: { outcome: 'planned', markdown: planOf(title, steps) },
  },
]
