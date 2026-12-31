import { z } from 'zod'
import type { Project } from '../project.ts'
import { capturesShowcaseExample } from './showcaseExamples.ts'
import type { FinishContract, Phase, Step } from './types.ts'

export const blocked = 'blocked'

/** A captures Showcase has no Preview, so its example shows `preview` null and a video. */
export function contractOf(phase: Phase, step: Step, project: Pick<Project, 'previews'>): FinishContract | null {
  const contract = (step === 'panel' ? phase.finish?.panel : phase.finish?.lead) ?? null
  if (!contract || phase.key !== 'showcase' || project.previews !== 'captures') return contract
  return { ...contract, example: capturesShowcaseExample }
}

export type CheckedFinish = { ok: true; fields: Record<string, unknown> } | { ok: false; problem: string }

/** Checks an agent's `finish` against its Phase's contract, with a problem the agent can act on. */
export function checkFinish(contract: FinishContract, outcome: string, fields: unknown): CheckedFinish {
  const allowed = [...contract.outcomes, blocked]
  if (!allowed.includes(outcome)) {
    return { ok: false, problem: `The outcome must be one of ${allowed.map((one) => `\`${one}\``).join(', ')}.` }
  }
  if (outcome === blocked) return { ok: true, fields: {} }
  const parsed = contract.fields.safeParse(fields ?? {})
  if (!parsed.success) {
    return {
      ok: false,
      problem: `The fields don't fit the \`${outcome}\` outcome:\n${z.prettifyError(parsed.error)}\n\nThey should look like ${JSON.stringify(contract.example)}. Call finish again with fields that fit.`,
    }
  }
  return { ok: true, fields: parsed.data }
}
