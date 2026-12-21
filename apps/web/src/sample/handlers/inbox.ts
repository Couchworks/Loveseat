import type { InboxItem, InboxKind, WorkItemStatus } from '@loveseat/shared'
import type { SampleHandlers, SampleStore } from '../types'
import { openQuestions } from './questions'

const kindOfStatus: Partial<Record<WorkItemStatus, InboxKind>> = {
  waiting_gate: 'gate',
  waiting_validation: 'validate',
  failed: 'failed',
}

// As the manager derives it: open Questions, Gates, Validations and failed Phases, the oldest first.
function inboxItems(store: SampleStore): InboxItem[] {
  const questions = openQuestions(store).map(({ sample, question }): InboxItem => ({
    id: `question-${question.id}`,
    kind: 'question',
    workItem: sample.workItem,
    since: question.askedAt,
    question,
  }))
  const waits = store.workItems.flatMap(({ workItem }): InboxItem[] => {
    const kind = kindOfStatus[workItem.status]
    return kind ? [{ id: `${kind}-${workItem.key}`, kind, workItem, since: workItem.updatedAt, question: null }] : []
  })
  return [...questions, ...waits].sort((a, b) => a.since.localeCompare(b.since))
}

function runnersToSignIn(store: SampleStore) {
  const used = new Set(
    store.projects.flatMap((project) => [project.defaultRunnerId, ...Object.values(project.phaseRunners)]),
  )
  return store.runners.filter((runner) => runner.signIn?.state === 'signed_out' && used.has(runner.id))
}

export const inboxHandlers: Pick<SampleHandlers, 'GET /api/inbox'> = {
  'GET /api/inbox': (store) => ({ items: inboxItems(store), runnersToSignIn: runnersToSignIn(store) }),
}
