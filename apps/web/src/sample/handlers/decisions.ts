import {
  defaultFlow,
  isRunActive,
  phaseAfter,
  sendsBackToImplement,
  skippedForSkill,
  type PhaseKey,
  type PhaseRun,
  type WorkItemStatus,
} from '@loveseat/shared'
import { refused } from '../problem'
import { now } from '../time'
import type { SampleHandlers, SampleStore, SampleWorkItem } from '../types'
import { cancelRun } from './runs'
import { detailsOf, sampleItemOf } from './workItems'

// Each decision moves the Work Item one step, as the manager would, but starts no Run: the sample never advances.

const currentPhaseRun = (sample: SampleWorkItem) =>
  sample.phaseRuns.filter((phaseRun) => phaseRun.phase === sample.workItem.phase).at(-1)

function refuseUnless(sample: SampleWorkItem, status: WorkItemStatus, what: string) {
  if (sample.workItem.status !== status) throw refused(`${sample.workItem.key} doesn't wait for ${what}.`)
}

function endPhaseRun(phaseRun: PhaseRun | undefined, status: PhaseRun['status'], by: string | null = null) {
  if (!phaseRun) return
  Object.assign(phaseRun, { status, decidedBy: by, endedAt: now() })
}

function setFlow(sample: SampleWorkItem, changes: Partial<SampleWorkItem['workItem']>) {
  Object.assign(sample.workItem, { waitReason: null, ...changes, updatedAt: now() })
}

type Start = { note?: string; noteBy?: string; loop?: number }

function startPhase(store: SampleStore, sample: SampleWorkItem, phase: PhaseKey, start: Start = {}) {
  const attempts = sample.phaseRuns.filter((phaseRun) => phaseRun.phase === phase)
  const latest = attempts.at(-1)
  const hasPanel = (defaultFlow.find((one) => one.key === phase)?.panel.length ?? 0) > 0
  sample.phaseRuns.push({
    id: store.nextId++,
    phase,
    attempt: attempts.length + 1,
    status: 'running',
    step: hasPanel ? 'panel' : 'lead',
    loop: start.loop ?? 0,
    note: start.note ?? null,
    noteBy: start.noteBy ?? null,
    skippedReason: null,
    decidedBy: null,
    parts: null,
    persona: latest?.persona ?? null,
    personaNote: latest?.personaNote ?? null,
    skill: latest?.skill ?? null,
    startedAt: now(),
    completedAt: null,
    endedAt: null,
  })
  setFlow(sample, { phase, status: 'running' })
}

export const decisionHandlers: Pick<
  SampleHandlers,
  | 'POST /api/work-items/:key/approve'
  | 'POST /api/work-items/:key/send-back'
  | 'POST /api/work-items/:key/accept'
  | 'POST /api/work-items/:key/retry'
  | 'POST /api/work-items/:key/run-again'
> = {
  'POST /api/work-items/:key/approve': (store, { params }) => {
    const sample = sampleItemOf(store, params.key)
    refuseUnless(sample, 'waiting_gate', 'an approval')
    endPhaseRun(currentPhaseRun(sample), 'done', store.user.login)
    startPhase(store, sample, phaseAfter(sample.workItem.phase)?.key ?? sample.workItem.phase)
    return detailsOf(store, sample)
  },
  'POST /api/work-items/:key/send-back': (store, { params, body }) => {
    const sample = sampleItemOf(store, params.key)
    const { status, phase, key } = sample.workItem
    const toImplement = status === 'waiting_validation' || (status === 'failed' && sendsBackToImplement(phase))
    if (!toImplement) refuseUnless(sample, 'waiting_gate', 'a decision')
    const phaseRun = currentPhaseRun(sample)
    endPhaseRun(phaseRun, 'sent_back', store.user.login)
    const by = { note: body.note, noteBy: store.user.login }
    if (toImplement) {
      for (const run of store.runs) if (run.workItemKey === key && isRunActive(run.status)) cancelRun(run)
      sample.workItem.reviewLoop = 0
      startPhase(store, sample, 'implement', by)
    } else {
      startPhase(store, sample, sample.workItem.phase, { ...by, loop: phaseRun?.loop })
    }
    return detailsOf(store, sample)
  },
  'POST /api/work-items/:key/accept': (store, { params }) => {
    const sample = sampleItemOf(store, params.key)
    refuseUnless(sample, 'waiting_validation', 'validation')
    const pullRequest = sample.workItem.pullRequest
    if (!pullRequest && sample.workItem.kind === 'skill') {
      endPhaseRun(currentPhaseRun(sample), 'done', store.user.login)
      setFlow(sample, { status: 'done' })
      return detailsOf(store, sample)
    }
    if (!pullRequest) throw refused(`${sample.workItem.key} has no pull request to merge. Send it back to Implement.`)
    endPhaseRun(currentPhaseRun(sample), 'done', store.user.login)
    setFlow(sample, { status: 'done', pullRequest: { ...pullRequest, merged: true } })
    return detailsOf(store, sample)
  },
  'POST /api/work-items/:key/retry': (store, { params }) => {
    const sample = sampleItemOf(store, params.key)
    refuseUnless(sample, 'failed', 'a retry')
    const phaseRun = currentPhaseRun(sample)
    if (phaseRun) Object.assign(phaseRun, { status: 'running', endedAt: null })
    setFlow(sample, { status: 'running' })
    return detailsOf(store, sample)
  },
  'POST /api/work-items/:key/run-again': (store, { params, body }) => {
    const sample = sampleItemOf(store, params.key)
    if (sample.workItem.status === 'closed') throw refused(`${sample.workItem.key} is closed.`)
    if (sample.workItem.kind === 'skill' && skippedForSkill.includes(body.phase))
      throw refused(`${sample.workItem.key} runs a skill: it has no Triage, Spec or Plan.`)
    const phaseRun = currentPhaseRun(sample)
    if (phaseRun && !phaseRun.endedAt) endPhaseRun(phaseRun, 'stopped')
    for (const question of sample.questions) if (!question.answer) question.closedAt ??= now()
    for (const run of store.runs) if (run.workItemKey === sample.workItem.key && isRunActive(run.status)) cancelRun(run)
    startPhase(store, sample, body.phase)
    return detailsOf(store, sample)
  },
}
