import {
  defaultFlow,
  runnerChoiceOf,
  isRunActive,
  splitParts,
  type Attachment,
  type ConfigResponse,
  type Contribution,
  type Finding,
  type PlannedPart,
  type PhaseKey,
  type PhaseRun,
  type PhaseRunStatus,
  type Preview,
  type Project,
  type PullRequest,
  type Question,
  type Run,
  type RunEvent,
  type RunStatus,
  type Runner,
  type Severity,
  type TranscriptEntry,
  type WorkItem,
  type WorkItemStatus,
  skillRunner,
} from '@loveseat/shared'
import { ago } from '../time'
import type { SampleWorkItem } from '../types'
import { numbered, transcriptOf } from './transcripts'

export type RunSpec = {
  runnerId: number
  repo: string
  branch?: string
  prompt: string
  status: RunStatus
  /** Minutes since it was created. */
  ago: number
  /** Minutes it ran, once finished. */
  minutes?: number
  workItemKey?: string | null
  phaseRunId?: number | null
  role?: string | null
  persona?: string | null
  step?: 'panel' | 'lead' | null
  part?: Run['part']
  model?: string
  error?: string | null
  summary?: string
  /** Replaces the transcript made up from its status. */
  transcript?: TranscriptEntry[]
}

export type FindingSpec = {
  title: string
  body: string
  severity: Severity
  file?: string
  line?: number
  decision?: 'fix' | 'dismiss'
  reason?: string
}

export type QuestionSpec = { text: string; answer?: string; answeredAgo?: number }

export type AttachmentSpec = { name: string; url: string; contentType: string; size: number }

export type ItemRunSpec = {
  role: string
  /** The Persona's name, when one shaped the Agent or is it. */
  persona?: string
  step?: 'panel' | 'lead'
  /** The Part of a split Implement it builds; its branch follows. */
  part?: Run['part']
  status?: RunStatus
  runnerId?: number
  /** Minutes after its Phase started. */
  after?: number
  minutes?: number
  error?: string
  contribution?: { outcome: string; markdown: string; fields?: Record<string, unknown> }
  findings?: FindingSpec[]
  question?: QuestionSpec
  attachments?: AttachmentSpec[]
  transcript?: TranscriptEntry[]
}

export type PhaseSpec = {
  phase: PhaseKey
  status: PhaseRunStatus
  /** Minutes since it started. */
  ago: number
  /** Minutes since it ended, for a finished attempt. */
  endedAgo?: number
  attempt?: number
  loop?: number
  step?: 'panel' | 'lead'
  note?: string
  noteBy?: string
  skippedReason?: string
  decidedBy?: string
  parts?: PlannedPart[]
  persona?: string
  personaNote?: string
  skill?: string
  runs?: ItemRunSpec[]
}

export type ItemSpec = {
  project: Project
  number: number
  title: string
  body: string
  phase: PhaseKey
  status: WorkItemStatus
  waitReason?: string
  kind?: WorkItem['kind']
  track: WorkItem['track']
  reviewLoop?: number
  pullRequest?: PullRequest
  preview?: Preview
  createdAgo: number
  updatedAgo: number
  phases: PhaseSpec[]
}

const levelOf = (role: string | null | undefined) =>
  [...defaultFlow.flatMap((phase) => [phase.lead, ...phase.panel]), skillRunner].find((agent) => agent?.name === role)
    ?.level ?? null

const efforts = { easy: 'low', medium: 'medium', hard: 'high' } as const

const finishedStatuses: PhaseRunStatus[] = ['done', 'skipped', 'sent_back', 'stopped', 'failed']
const completedStatuses: PhaseRunStatus[] = ['waiting_gate', 'waiting_validation', 'done']

/** Builds the sample's Runs and Work Items, numbering every row once. */
export function createKit(runners: Runner[], config: ConfigResponse, siteDefaultRunnerId: number | null) {
  let lastId = 0
  const id = () => ++lastId
  const runs: Run[] = []
  const events = new Map<number, RunEvent[]>()

  function run(spec: RunSpec): Run {
    const runner = runners.find((one) => one.id === spec.runnerId)!
    // A Persona that joins a Panel is no Agent of the Flow, and runs at medium unless it says otherwise.
    const level = levelOf(spec.role) ?? (spec.persona ? 'medium' : null)
    const active = isRunActive(spec.status)
    const minutes = spec.minutes ?? 4
    const started = spec.status !== 'queued'
    const made: Run = {
      id: id(),
      runnerId: runner.id,
      runnerName: runner.name,
      workItemKey: spec.workItemKey ?? null,
      phaseRunId: spec.phaseRunId ?? null,
      role: spec.role ?? null,
      persona: spec.persona ?? null,
      step: spec.step ?? null,
      part: spec.part ?? null,
      repo: spec.repo,
      branch: spec.branch ?? '',
      prompt: spec.prompt,
      vendor: runner.vendor,
      model: spec.model ?? config.models[runner.vendor][level ?? 'medium'],
      level,
      effort: level && efforts[level],
      status: spec.status,
      exitCode: active ? null : spec.status === 'succeeded' ? 0 : 1,
      error: spec.error ?? null,
      costUsd: active || runner.vendor === 'codex' ? null : Math.round((0.18 + minutes * 0.09) * 100) / 100,
      inputTokens: active ? null : 1800 * minutes,
      outputTokens: active ? null : 420 * minutes,
      durationMs: active ? null : minutes * 60_000,
      createdAt: ago(spec.ago),
      startedAt: started ? ago(spec.ago - 0.1) : null,
      endedAt: active ? null : ago(spec.ago - 0.1 - minutes),
    }
    runs.push(made)
    events.set(
      made.id,
      spec.transcript
        ? numbered(made, spec.transcript)
        : transcriptOf(made, spec.summary ?? 'Done: the change is in and the tests pass.'),
    )
    return made
  }

  function item(spec: ItemSpec): SampleWorkItem {
    const key = `${spec.project.key}-${spec.number}`
    const made: SampleWorkItem = {
      workItem: {
        id: id(),
        key,
        projectKey: spec.project.key,
        repo: spec.project.repo,
        issueNumber: spec.number + 100,
        issueUrl: `https://github.com/${spec.project.repo}/issues/${spec.number + 100}`,
        title: spec.title,
        body: spec.body,
        phase: spec.phase,
        status: spec.status,
        waitReason: spec.waitReason ?? null,
        kind: spec.kind ?? 'change',
        track: spec.track,
        reviewLoop: spec.reviewLoop ?? 0,
        pullRequest: spec.pullRequest ?? null,
        preview: spec.preview ?? null,
        createdAt: ago(spec.createdAgo),
        updatedAt: ago(spec.updatedAgo),
      },
      phaseRuns: [],
      contributions: [],
      questions: [],
      findings: [],
      attachments: [],
    }
    for (const phase of spec.phases) addPhase(made, spec, phase)
    return made
  }

  function addPhase(made: SampleWorkItem, spec: ItemSpec, phase: PhaseSpec) {
    const ended = finishedStatuses.includes(phase.status)
    const approvedPlan = made.phaseRuns.filter((one) => one.phase === 'plan' && one.decidedBy).at(-1)
    const endedAt = ago(phase.endedAgo ?? phase.ago - 10)
    const phaseRun: PhaseRun = {
      id: id(),
      phase: phase.phase,
      attempt: phase.attempt ?? 1,
      status: phase.status,
      step: phase.step ?? 'lead',
      loop: phase.loop ?? 0,
      note: phase.note ?? null,
      noteBy: phase.noteBy ?? null,
      skippedReason: phase.skippedReason ?? null,
      decidedBy: phase.decidedBy ?? null,
      parts: phase.parts ? splitParts(made.workItem.key, approvedPlan!.id, phase.parts) : null,
      persona: phase.persona ?? null,
      personaNote: phase.personaNote ?? null,
      skill: phase.skill ?? null,
      startedAt: ago(phase.ago),
      completedAt: completedStatuses.includes(phase.status) ? endedAt : null,
      endedAt: ended ? endedAt : null,
    }
    made.phaseRuns.push(phaseRun)
    for (const runSpec of phase.runs ?? []) addRun(made, spec, phase, phaseRun, runSpec)
  }

  function addRun(made: SampleWorkItem, spec: ItemSpec, phase: PhaseSpec, phaseRun: PhaseRun, runSpec: ItemRunSpec) {
    const { workItem } = made
    const status = runSpec.status ?? (phase.status === 'running' ? 'running' : 'succeeded')
    const runner = runSpec.runnerId ?? runnerChoiceOf(spec.project, phase.phase, siteDefaultRunnerId)!.runnerId
    const madeRun = run({
      runnerId: runner,
      repo: workItem.repo,
      branch: phaseRun.parts?.find((one) => one.number === runSpec.part?.number)?.branch ?? `loveseat/${workItem.key}`,
      prompt: `You are the ${runSpec.role} of Work Item ${workItem.key} of Project ${spec.project.key}: ${workItem.title}\n\nCall read_work_item first.`,
      status,
      ago: phase.ago - (runSpec.after ?? 0),
      minutes: runSpec.minutes,
      workItemKey: workItem.key,
      phaseRunId: phaseRun.id,
      role: runSpec.role,
      persona: runSpec.persona,
      step: runSpec.step ?? 'lead',
      part: runSpec.part ?? null,
      error: runSpec.error,
      summary: runSpec.contribution?.markdown.split('\n')[0].replace(/^#+\s*/, ''),
      transcript: runSpec.transcript,
    })
    // As the manager words it; done() renumbers the Run.
    if (status === 'failed' && phase.status === 'failed' && !spec.waitReason) {
      workItem.waitReason = `Run ${madeRun.id} of the ${runSpec.role} failed: ${runSpec.error}`
    }
    const at = madeRun.endedAt ?? madeRun.createdAt
    if (runSpec.contribution) {
      const contribution: Contribution = {
        id: id(),
        runId: madeRun.id,
        phaseRunId: phaseRun.id,
        role: runSpec.role,
        markdown: runSpec.contribution.markdown,
        outcome: runSpec.contribution.outcome,
        fields: runSpec.contribution.fields ?? {},
        createdAt: at,
      }
      made.contributions.push(contribution)
    }
    for (const finding of runSpec.findings ?? []) {
      made.findings.push({
        id: id(),
        phaseRunId: phaseRun.id,
        runId: madeRun.id,
        raisedBy: runSpec.role,
        loop: phaseRun.loop,
        title: finding.title,
        body: finding.body,
        severity: finding.severity,
        file: finding.file ?? null,
        line: finding.line ?? null,
        decision: finding.decision ?? null,
        reason: finding.reason ?? null,
      } satisfies Finding)
    }
    if (runSpec.question) {
      const answered = runSpec.question.answer !== undefined
      made.questions.push({
        id: id(),
        workItemKey: workItem.key,
        workItemTitle: workItem.title,
        runId: madeRun.id,
        text: runSpec.question.text,
        answer: runSpec.question.answer ?? null,
        answeredBy: answered ? 'sam-sample' : null,
        answeredAt: answered ? ago(runSpec.question.answeredAgo ?? 0) : null,
        closedAt: null,
        askedAt: at,
      } satisfies Question)
    }
    for (const attachment of runSpec.attachments ?? []) {
      made.attachments.push({ id: id(), runId: madeRun.id, createdAt: at, ...attachment } satisfies Attachment)
    }
  }

  /** Numbers the Runs by when they were made, as the manager does. */
  function done(items: SampleWorkItem[]) {
    const order = [...runs].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const renumbered = new Map(order.map((one, at) => [one.id, at + 1]))
    const runIdOf = (old: number) => renumbered.get(old)!
    const runsById = order.map((one) => ({ ...one, id: runIdOf(one.id) }))
    const eventsById = new Map([...events].map(([old, list]) => [runIdOf(old), list]))
    for (const made of items) {
      const { workItem } = made
      workItem.waitReason &&= workItem.waitReason.replace(/^Run (\d+) /, (_, old) => `Run ${runIdOf(Number(old))} `)
      for (const list of [made.contributions, made.findings, made.attachments]) {
        for (const row of list) row.runId = runIdOf(row.runId)
      }
      for (const question of made.questions) question.runId = question.runId && runIdOf(question.runId)
    }
    return { runs: runsById, events: eventsById, nextId: lastId + 1, nextRunId: runsById.length + 1 }
  }

  return { run, item, done }
}

export type Kit = ReturnType<typeof createKit>
