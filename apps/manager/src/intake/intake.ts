import type { PhaseKey } from '@loveseat/shared'
import type { RunRow } from '../db/schema.ts'
import type { FlowContext } from '../flow/context.ts'
import { accept, approve, retry, runAgain, sendBack } from '../flow/decisions.ts'
import { recoverStarts } from '../flow/recover.ts'
import type { IssueLink } from '../github/client.ts'
import { createInOrder } from '../github/inOrder.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { ask, finish, readWorkItem } from './agentTools.ts'
import { answer } from './answer.ts'
import { attachmentUploadUrl, previewUploadCommand } from './artifactTools.ts'
import { blockerClosed, checkBlockers, dependenciesChanged, recheckHeld } from './blockers.ts'
import type { IntakeContext } from './context.ts'
import { deploymentStatus, type DeploymentStatus } from './deployments.ts'
import { issueClosed, issueCommented, issueEdited, issueLabeled, issueReopened, issueUnlabeled } from './issues.ts'
import { createReporter } from './report.ts'
import { intakeRunHooks } from './runHooks.ts'

/** Everything that moves a Work Item: GitHub's events, the agent's tools, and Users in the web app. */
export function createIntake(base: IntakeContext) {
  const pending = new Set<Promise<unknown>>()
  const reporter = createReporter(base)
  const refresh = (workItemId: number) => {
    const work = reporter(workItemId)
    pending.add(work)
    void work.finally(() => pending.delete(work))
    return work
  }
  const blockerChecks = createInOrder()
  const context: FlowContext = {
    ...base,
    refresh,
    checkBlockers: (workItemId, cleared) =>
      blockerChecks(String(workItemId), () => checkBlockers(context, workItemId, cleared)),
  }

  return {
    hooks: intakeRunHooks(context),
    recover: () => recoverStarts(context),
    readWorkItem: (run: RunRow) => readWorkItem(context, run),
    ask: (run: RunRow, text: string) => ask(context, run, text),
    finish: (run: RunRow, summary: string, outcome: string, fields: unknown, attachments: string[] = []) =>
      finish(context, run, summary, outcome, fields, attachments),
    attachmentUploadUrl: (run: RunRow, name: string, contentType: string) =>
      attachmentUploadUrl(context, run, name, contentType),
    previewUpload: (run: RunRow, dir: string) => previewUploadCommand(context, run, dir),
    deploymentStatus: (repo: string, status: DeploymentStatus) => deploymentStatus(context, repo, status),
    answer: (questionId: number, text: string, by: string) => answer(context, questionId, text, by, 'inbox'),
    approve: (found: WorkItemWithProject, by: string) => approve(context, found, by),
    sendBack: (found: WorkItemWithProject, note: string, by: string) => sendBack(context, found, note, by),
    accept: (found: WorkItemWithProject, by: string) => accept(context, found, by),
    retry: (found: WorkItemWithProject) => retry(context, found),
    runAgain: (found: WorkItemWithProject, phase: PhaseKey) => runAgain(context, found, phase),
    issueLabeled: (repo: string, label: string, issue: Parameters<typeof issueLabeled>[3]) =>
      issueLabeled(context, repo, label, issue),
    issueUnlabeled: (repo: string, label: string, issueNumber: number) =>
      issueUnlabeled(context, repo, label, issueNumber),
    issueClosed: (repo: string, issueNumber: number) => issueClosed(context, repo, issueNumber),
    issueReopened: (repo: string, issue: Parameters<typeof issueReopened>[2]) => issueReopened(context, repo, issue),
    blockerClosed: (installationId: number, repo: string, issueNumber: number) =>
      blockerClosed(context, installationId, repo, issueNumber),
    dependenciesChanged: (blocked: IssueLink, removed?: IssueLink) => dependenciesChanged(context, blocked, removed),
    recheckHeld: () => recheckHeld(context),
    issueEdited: (repo: string, issueNumber: number, changed: Parameters<typeof issueEdited>[3]) =>
      issueEdited(context, repo, issueNumber, changed),
    issueCommented: (repo: string, issueNumber: number, comment: { body: string; login: string }) =>
      issueCommented(context, repo, issueNumber, comment),
    async idle() {
      while (pending.size > 0) await Promise.allSettled(pending)
    },
    busy: () => pending.size > 0,
  }
}

export type Intake = ReturnType<typeof createIntake>
