import type { WorkItemResponse } from '@sofa-lite/shared'
import { attachmentsOfWorkItem } from '../artifacts/attachments.ts'
import type { Db } from '../db/index.ts'
import { findingsOf, toFinding } from '../flow/findings.ts'
import { phaseRunsOf, toPhaseRun } from '../flow/phaseRuns.ts'
import { runsOfWorkItem } from '../runs/store.ts'
import { contributionsOf, toContribution } from './contributions.ts'
import { questionsOf, toQuestion } from './questions.ts'
import { findWorkItem, toWorkItem } from './store.ts'

export function workItemDetails(db: Db, workItemId: number): WorkItemResponse {
  const found = findWorkItem(db, workItemId)!
  return {
    workItem: toWorkItem(found),
    phaseRuns: phaseRunsOf(db, workItemId).map(toPhaseRun),
    runs: runsOfWorkItem(db, workItemId),
    contributions: contributionsOf(db, workItemId).map(toContribution),
    questions: questionsOf(db, workItemId).map(toQuestion),
    findings: findingsOf(db, workItemId).map(toFinding),
    attachments: attachmentsOfWorkItem(db, workItemId),
  }
}
