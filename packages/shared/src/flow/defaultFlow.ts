import { contract } from './contract.ts'
import { builder, integrator, lead, planners, reviewers, showcaser, triager } from './agents.ts'
import { implementFields, noFields, reviewFields, showcaseFields, triagedFields, triageFields } from './fields.ts'
import {
  partInstructions,
  partsIntegrationInstructions,
  phaseInstructions,
  reviewTriageInstructions,
  synthesisInstructions,
} from './instructions.ts'
import { planFields } from './parts.ts'
import type { Persona } from './personas/persona.ts'
import { withPersona } from './personas/withPersona.ts'
import type { Skill } from './skills/skill.ts'
import { withSkill } from './skills/withSkill.ts'
import type { FinishContract, Flow, Phase, PhaseKey } from './types.ts'

const solo = (key: PhaseKey, name: string, agent: Phase['lead'], finish: FinishContract): Phase => ({
  key,
  name,
  pattern: 'solo',
  gate: 'auto',
  instructions: phaseInstructions[key],
  leadInstructions: null,
  lead: agent,
  panel: [],
  mayAsk: false,
  skippedOnSmallTrack: false,
  finish: { lead: finish, panel: null },
})

export const defaultFlow: Flow = [
  solo('triage', 'Triage', triager, contract('triaged', triageFields, { track: 'small' })),
  {
    ...solo('spec', 'Spec', lead, contract('specified', noFields)),
    gate: 'approve',
    mayAsk: true,
    skippedOnSmallTrack: true,
  },
  {
    ...solo('plan', 'Plan', lead, contract('planned', noFields)),
    pattern: 'panel',
    gate: 'approve',
    panel: planners,
    leadInstructions: `${synthesisInstructions} ${phaseInstructions.plan}`,
    mayAsk: true,
    skippedOnSmallTrack: true,
    finish: {
      lead: contract('planned', planFields, {
        parts: [
          { title: 'Shared schema', scope: 'The zod schema and its migration.', dependsOn: [] },
          { title: 'Web page', scope: 'The page that shows it.', dependsOn: [1] },
        ],
      }),
      panel: contract('planned', noFields),
    },
  },
  {
    ...solo('implement', 'Implement', builder, contract('implemented', implementFields, { pullRequest: 12 })),
    mayAsk: true,
  },
  {
    ...solo('review', 'Review', lead, contract('triaged', triagedFields)),
    pattern: 'review',
    panel: reviewers,
    leadInstructions: reviewTriageInstructions,
    finish: {
      lead: contract('triaged', triagedFields, {
        decisions: [{ finding: 1, decision: 'fix', reason: 'It breaks X.' }],
      }),
      panel: contract('reviewed', reviewFields, {
        findings: [
          { title: 'Off by one', body: 'The loop skips the last item.', severity: 'high', file: 'src/a.ts', line: 3 },
        ],
      }),
    },
  },
  solo('integrate', 'Integrate', integrator, contract('integrated', noFields)),
  solo(
    'showcase',
    'Showcase',
    showcaser,
    contract('showcased', showcaseFields, {
      preview: 'https://loveseat-web-1--web.preview.example.com/',
      checks: [
        {
          title: 'The settings page offers dark mode',
          steps: ['Open /settings', 'Switch Theme to Dark'],
          expected: 'The page turns dark at once.',
          screenshot: 'https://artifacts.example.com/runs/12/dark-mode.png',
          video: null,
          result: 'pass',
          note: '',
        },
      ],
    }),
  ),
  {
    ...solo('validate', 'Validate', null, contract('accepted', noFields)),
    pattern: 'human',
    gate: 'approve',
    finish: null,
  },
]

/** How many times a `fix` from Review may send the work back to Implement. */
export const reviewLoopCap = 2

export const phaseOf = (key: PhaseKey) => defaultFlow.find((phase) => phase.key === key)!

export const phaseAfter = (key: PhaseKey) =>
  defaultFlow[defaultFlow.findIndex((phase) => phase.key === key) + 1] ?? null

const indexOf = (key: PhaseKey) => defaultFlow.findIndex((phase) => phase.key === key)

/** A User sends a Phase past Implement, failed or waiting for validation, back to Implement. */
export const sendsBackToImplement = (key: PhaseKey) => indexOf(key) > indexOf('implement')

/** Implement split into Parts: a Builder per Part, side by side as their dependencies allow, then an Integrator. */
export const splitImplement: Phase = {
  ...phaseOf('implement'),
  pattern: 'parts',
  instructions: partInstructions,
  leadInstructions: partsIntegrationInstructions,
  lead: integrator,
  panel: [builder],
  finish: {
    lead: contract('implemented', implementFields, { pullRequest: 12 }),
    panel: contract('implemented', noFields),
  },
}

type AttemptShape = { phase: PhaseKey; parts: unknown; persona?: Persona | null; skill?: Skill | null }

const basePhase = ({ phase, parts, skill }: AttemptShape) => {
  if (skill) return withSkill(phaseOf(phase))
  return parts ? splitImplement : phaseOf(phase)
}

/**
 * The Phase an attempt plays: run by the Skill Runner when a skill is frozen on it, else split when it has
 * Parts frozen on it, and with the Persona chosen for it, if any.
 */
export function phaseOfRun(phaseRun: AttemptShape) {
  const phase = basePhase(phaseRun)
  return phaseRun.persona ? withPersona(phase, phaseRun.persona) : phase
}
