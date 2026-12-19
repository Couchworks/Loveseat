import { defaultFlow, type Phase, type PhaseRun, type WorkItemResponse } from '@sofa-lite/shared'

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

/** The lead's Contributions of a Phase, newest attempt first: the spec, the plan's Synthesis. */
export function leadContributions(data: WorkItemResponse, phaseKey: Phase['key']) {
  const attempts = data.phaseRuns.filter((phaseRun) => phaseRun.phase === phaseKey).reverse()
  return attempts.flatMap((phaseRun) =>
    contributionsOfPhaseRun(data, phaseRun.id)
      .filter((contribution) => data.runs.find((run) => run.id === contribution.runId)?.role === leadOf(phaseKey))
      .map((contribution) => ({ phaseRun, contribution })),
  )
}

const leadOf = (phaseKey: Phase['key']) => defaultFlow.find((phase) => phase.key === phaseKey)?.lead?.name
