import { partProgressOf } from '@loveseat/shared'
import { findingsOf, toFinding } from '../flow/findings.ts'
import { phaseRunsOf } from '../flow/phaseRuns.ts'
import { partRunsOf } from '../runs/partRuns.ts'
import { contributionsOf, latestGuide } from '../workItems/contributions.ts'
import { findWorkItem, updateWorkItem } from '../workItems/store.ts'
import { tryGitHub, type IntakeContext } from './context.ts'
import { reportComment } from './reportComment.ts'

/** Keeps one Report comment per Work Item, created when its Flow starts or waits on blockers, then edited in place. */
export function createReporter(context: IntakeContext) {
  const { db, config } = context
  const chains = new Map<number, Promise<void>>()

  async function write(workItemId: number) {
    const found = findWorkItem(db, workItemId)
    if (!found) return
    const { item, project } = found
    const phaseRuns = phaseRunsOf(db, item.id)
    if (phaseRuns.length === 0 && item.reportCommentId === null && item.status !== 'waiting_blocker') return
    const implement = phaseRuns.filter((phaseRun) => phaseRun.phase === 'implement').at(-1)
    const body = reportComment({
      item,
      phaseRuns,
      latest: contributionsOf(db, item.id).at(-1) ?? null,
      findings: findingsOf(db, item.id).map(toFinding),
      guide: latestGuide(db, item.id),
      split: implement?.parts ? partProgressOf(implement.parts, partRunsOf(db, implement.id)) : null,
      publicUrl: config.publicUrl,
      privateAttachments: project.privateAttachments,
      artifactsUrl: config.artifacts?.url ?? null,
    })
    const issue = { installationId: project.installationId, repo: project.repo, issueNumber: item.issueNumber }
    if (item.reportCommentId !== null) {
      await tryGitHub(context, `edit the Report of ${item.key}`, (github) =>
        github.updateComment(issue, item.reportCommentId!, body),
      )
      return
    }
    const commentId = await tryGitHub(context, `post the Report of ${item.key}`, (github) =>
      github.createComment(issue, body),
    )
    if (commentId !== null) updateWorkItem(db, item.id, { reportCommentId: commentId })
  }

  // One write at a time per Work Item, so two quick refreshes never post two Reports.
  return function refresh(workItemId: number) {
    const next = (chains.get(workItemId) ?? Promise.resolve()).then(() => write(workItemId))
    const settled = next.catch((error) => console.error(`Report of Work Item ${workItemId}:`, error))
    chains.set(workItemId, settled)
    void settled.then(() => chains.get(workItemId) === settled && chains.delete(workItemId))
    return settled
  }
}

export type Refresh = ReturnType<typeof createReporter>
