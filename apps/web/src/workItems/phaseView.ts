import {
  defaultFlow,
  partProgressOf,
  showcaseFields,
  type Phase,
  type PhaseRun,
  type WorkItemResponse,
} from '@loveseat/shared'

export type PhaseView = {
  phase: Phase
  attempts: PhaseRun[]
  latest: PhaseRun | null
  current: boolean
}

export function phaseViews(data: WorkItemResponse): PhaseView[] {
  const { workItem } = data
  return defaultFlow.map((phase) => {
    const ofPhase = data.phaseRuns.filter((phaseRun) => phaseRun.phase === phase.key)
    return {
      phase,
      attempts: ofPhase.filter((phaseRun) => phaseRun.status !== 'skipped'),
      latest: ofPhase.at(-1) ?? null,
      current: phase.key === workItem.phase && workItem.status !== 'done' && workItem.status !== 'closed',
    }
  })
}

export const runsOfPhaseRun = (data: WorkItemResponse, phaseRunId: number) =>
  data.runs.filter((run) => run.phaseRunId === phaseRunId).reverse()

export const contributionsOfPhaseRun = (data: WorkItemResponse, phaseRunId: number) =>
  data.contributions.filter((contribution) => contribution.phaseRunId === phaseRunId)

export const contributionOfRun = (data: WorkItemResponse, runId: number) =>
  data.contributions.find((contribution) => contribution.runId === runId)

/** The lead's Contributions of a Phase, newest attempt first: the spec, the plan's Synthesis, a split Implement's Integrator. */
export function leadContributions(data: WorkItemResponse, phaseKey: Phase['key']) {
  const attempts = data.phaseRuns.filter((phaseRun) => phaseRun.phase === phaseKey).reverse()
  return attempts.flatMap((phaseRun) =>
    contributionsOfPhaseRun(data, phaseRun.id)
      .filter((contribution) => data.runs.find((run) => run.id === contribution.runId)?.step === 'lead')
      .map((contribution) => ({ phaseRun, contribution })),
  )
}

/** The guide of the latest Showcase that finished `showcased`, with its Contribution. */
export function latestGuide(data: WorkItemResponse) {
  const latest = leadContributions(data, 'showcase').find(({ contribution }) => contribution.outcome === 'showcased')
  const parsed = latest && showcaseFields.safeParse(latest.contribution.fields)
  return latest && parsed?.success ? { ...latest, guide: parsed.data } : null
}

export const attachmentsOfRun = (data: WorkItemResponse, runId: number) =>
  data.attachments.filter((attachment) => attachment.runId === runId)

/** Why a Phase was skipped in its latest attempt, if it was. */
const skippedReasonOf = (data: WorkItemResponse, phaseKey: Phase['key']) => {
  const latest = data.phaseRuns.filter((phaseRun) => phaseRun.phase === phaseKey).at(-1)
  return latest?.status === 'skipped' ? latest.skippedReason : null
}

export const showcaseSkipped = (data: WorkItemResponse) => skippedReasonOf(data, 'showcase')
export const reviewSkipped = (data: WorkItemResponse) => skippedReasonOf(data, 'review')

/** Where each Part of a split Implement attempt stands, or null when the attempt isn't split. */
export function partsOfAttempt(data: WorkItemResponse, phaseRun: PhaseRun) {
  if (!phaseRun.parts) return null
  const runs = runsOfPhaseRun(data, phaseRun.id).sort((a, b) => a.id - b.id)
  return partProgressOf(
    phaseRun.parts,
    runs.map((run) => ({
      id: run.id,
      part: run.part?.number ?? null,
      step: run.step,
      status: run.status,
      outcome: contributionOfRun(data, run.id)?.outcome ?? null,
    })),
  )
}
