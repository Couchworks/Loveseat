import type { InboxItem, InboxKind, WorkItemStatus } from '@sofa-lite/shared'
import type { Db } from '../db/index.ts'
import { openQuestions, toQuestion } from './questions.ts'
import { findWorkItem, listWorkItems, toWorkItem } from './store.ts'

const kindOfStatus: Partial<Record<WorkItemStatus, InboxKind>> = {
  waiting_gate: 'gate',
  waiting_validation: 'validate',
  failed: 'failed',
}

/** What waits on a User: open Questions, Gates, Validations and failed Phases, the oldest first. */
export function inboxItems(db: Db): InboxItem[] {
  const questions = openQuestions(db).map((row): InboxItem => {
    const found = findWorkItem(db, row.item.id)!
    return {
      id: `question-${row.question.id}`,
      kind: 'question',
      workItem: toWorkItem(found),
      since: row.question.askedAt,
      question: toQuestion(row),
    }
  })
  const waits = listWorkItems(db).flatMap((found): InboxItem[] => {
    const kind = kindOfStatus[found.item.status]
    if (!kind) return []
    return [
      {
        id: `${kind}-${found.item.key}`,
        kind,
        workItem: toWorkItem(found),
        since: found.item.updatedAt,
        question: null,
      },
    ]
  })
  return [...questions, ...waits].sort((a, b) => a.since.localeCompare(b.since))
}
