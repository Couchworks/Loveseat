import type { WorkItemResponse } from '@loveseat/shared'
import { attachmentsOfWorkItem } from '../artifacts/attachments.ts'
import { browserUrls } from '../artifacts/browserUrls.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import { findingsOf, toFinding } from '../flow/findings.ts'
import { phaseRunsOf, toPhaseRun } from '../flow/phaseRuns.ts'
import { runsOfWorkItem } from '../runs/store.ts'
import { contributionsOf, toContribution } from './contributions.ts'
import { questionsOf, toQuestion } from './questions.ts'
import { findWorkItem, toWorkItem } from './store.ts'

export function workItemDetails(db: Db, config: Config, workItemId: number): WorkItemResponse {
  const found = findWorkItem(db, workItemId)!
  const attachments = attachmentsOfWorkItem(db, workItemId)
  const urls = browserUrls(config.publicUrl, config.artifacts?.url ?? null, attachments)
  return {
    workItem: toWorkItem(found),
    phaseRuns: phaseRunsOf(db, workItemId).map(toPhaseRun),
    runs: runsOfWorkItem(db, workItemId),
    contributions: contributionsOf(db, workItemId).map(toContribution).map(urls.contribution),
    questions: questionsOf(db, workItemId).map(toQuestion),
    findings: findingsOf(db, workItemId).map(toFinding),
    attachments: attachments.map(urls.attachment),
  }
}
