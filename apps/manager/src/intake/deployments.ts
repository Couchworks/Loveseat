import type { FlowContext } from '../flow/context.ts'
import { findWorkItemByKey, setPreview } from '../workItems/store.ts'

export type DeploymentStatus = { state: string; environmentUrl: string | null; ref: string; sha: string }

const workItemKeyOfBranch = (ref: string) =>
  ref.match(/^(?:refs\/heads\/)?loveseat\/([A-Z][A-Z0-9]*-\d+)$/)?.[1] ?? null

/** A successful deployment of a Work Item's branch by the Project's CI becomes its Preview. */
export async function deploymentStatus(context: FlowContext, repo: string, status: DeploymentStatus) {
  if (status.state !== 'success' || !status.environmentUrl) return
  const key = workItemKeyOfBranch(status.ref)
  const found = key ? findWorkItemByKey(context.db, key) : null
  if (!found || found.project.repo.toLowerCase() !== repo.toLowerCase()) return
  setPreview(context.db, found.item.id, { url: status.environmentUrl, source: 'ci', sha: status.sha })
  await context.refresh(found.item.id)
}
