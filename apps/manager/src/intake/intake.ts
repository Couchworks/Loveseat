import type { ContributionOutcome } from '@sofa-lite/shared'
import type { RunRow } from '../db/schema.ts'
import type { WorkItemWithProject } from '../workItems/store.ts'
import { ask, finish, readWorkItem } from './agentTools.ts'
import { answer } from './answer.ts'
import type { IntakeContext } from './context.ts'
import { issueClosed, issueCommented, issueEdited, issueLabeled, issueReopened } from './issues.ts'
import { createReporter } from './report.ts'
import { intakeRunHooks } from './runHooks.ts'
import { startWorkItemRun } from './startRun.ts'

/** Everything that moves a Work Item: GitHub's events, the agent's tools, and Users in the web app. */
export function createIntake(context: IntakeContext) {
  const pending = new Set<Promise<unknown>>()
  const reporter = createReporter(context)
  const refresh = (workItemId: number) => {
    const work = reporter(workItemId)
    pending.add(work)
    void work.finally(() => pending.delete(work))
    return work
  }

  return {
    hooks: intakeRunHooks(context, refresh),
    startRun: (found: WorkItemWithProject, choice: { runnerId?: number; model?: string }) =>
      startWorkItemRun(context, refresh, found, choice),
    readWorkItem: (run: RunRow) => readWorkItem(context, run),
    ask: (run: RunRow, text: string) => ask(context, refresh, run, text),
    finish: (run: RunRow, summary: string, outcome: ContributionOutcome) =>
      finish(context, refresh, run, summary, outcome),
    answer: (questionId: number, text: string, by: string) => answer(context, refresh, questionId, text, by, 'inbox'),
    issueLabeled: (repo: string, label: string, issue: Parameters<typeof issueLabeled>[3]) =>
      issueLabeled(context, repo, label, issue),
    issueClosed: (repo: string, issueNumber: number) => issueClosed(context, refresh, repo, issueNumber),
    issueReopened: (repo: string, issue: Parameters<typeof issueReopened>[3]) =>
      issueReopened(context, refresh, repo, issue),
    issueEdited: (repo: string, issue: Parameters<typeof issueEdited>[2]) => issueEdited(context, repo, issue),
    issueCommented: (repo: string, issueNumber: number, comment: { body: string; login: string }) =>
      issueCommented(context, refresh, repo, issueNumber, comment),
    async idle() {
      while (pending.size > 0) await Promise.allSettled(pending)
    },
    busy: () => pending.size > 0,
  }
}

export type Intake = ReturnType<typeof createIntake>
