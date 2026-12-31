import type { PhaseKey, Preview, WorkItem, WorkItemKind, WorkItemStatus } from '@loveseat/shared'
import { and, desc, eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { projects, workItems, type ProjectRow, type WorkItemRow } from '../db/schema.ts'
import { takeItemNumber } from '../projects/store.ts'

export type WorkItemWithProject = { item: WorkItemRow; project: ProjectRow }

export const toWorkItem = ({ item, project }: WorkItemWithProject): WorkItem => ({
  id: item.id,
  key: item.key,
  projectKey: project.key,
  repo: project.repo,
  issueNumber: item.issueNumber,
  issueUrl: `https://github.com/${project.repo}/issues/${item.issueNumber}`,
  title: item.title,
  body: item.body,
  phase: item.phase,
  status: item.status,
  waitReason: item.waitReason,
  kind: item.kind,
  track: item.track,
  reviewLoop: item.reviewLoop,
  pullRequest: item.prNumber && item.prUrl ? { number: item.prNumber, url: item.prUrl, merged: item.prMerged } : null,
  preview: previewOf(item),
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
})

export const previewOf = (item: WorkItemRow): Preview | null =>
  item.previewUrl && item.previewSource && item.previewAt
    ? { url: item.previewUrl, source: item.previewSource, sha: item.previewSha, at: item.previewAt }
    : null

const withProject = (db: Db) =>
  db
    .select({ item: workItems, project: projects })
    .from(workItems)
    .innerJoin(projects, eq(projects.id, workItems.projectId))

export const listWorkItems = (db: Db, projectId?: number) =>
  withProject(db)
    .where(projectId === undefined ? undefined : eq(workItems.projectId, projectId))
    .orderBy(desc(workItems.updatedAt))
    .limit(500)
    .all()

export const findWorkItem = (db: Db, id: number) => withProject(db).where(eq(workItems.id, id)).get() ?? null

export const findWorkItemByKey = (db: Db, key: string) => withProject(db).where(eq(workItems.key, key)).get() ?? null

export const heldWorkItems = (db: Db) => withProject(db).where(eq(workItems.status, 'waiting_blocker')).all()

export const findWorkItemOfIssue = (db: Db, project: ProjectRow, issueNumber: number) =>
  db
    .select()
    .from(workItems)
    .where(and(eq(workItems.projectId, project.id), eq(workItems.issueNumber, issueNumber)))
    .get() ?? null

type Issue = { number: number; title: string; body: string | null; labels: string[] }

/**
 * Creates the Work Item of an issue once; a second call for the same issue returns null. `held` creates it already
 * waiting on its blockers, so a crash before the check never leaves it running with no Phase.
 */
export function createWorkItem(
  db: Db,
  project: ProjectRow,
  issue: Issue,
  kind: WorkItemKind = 'change',
  held?: { waitReason: string },
): WorkItemRow | null {
  // better-sqlite3 runs the transaction on the one connection, so the queries inside may use `db`.
  return db.transaction(() => {
    if (findWorkItemOfIssue(db, project, issue.number)) return null
    const number = takeItemNumber(db, project.id)
    return db
      .insert(workItems)
      .values({
        key: `${project.key}-${number}`,
        projectId: project.id,
        issueNumber: issue.number,
        title: issue.title,
        body: issue.body ?? '',
        labels: issue.labels,
        kind,
        ...(held && { status: 'waiting_blocker' as const, waitReason: held.waitReason }),
      })
      .returning()
      .get()
  })
}

export const updateWorkItem = (
  db: Db,
  id: number,
  fields: Partial<Omit<WorkItemRow, 'id' | 'key' | 'projectId' | 'issueNumber' | 'createdAt' | 'updatedAt'>>,
) =>
  db
    .update(workItems)
    .set({ ...fields, updatedAt: new Date().toISOString() })
    .where(eq(workItems.id, id))
    .run()

// `updatedAt` stays: the Inbox shows it as when the wait began, which a label doesn't change.
export const setLabels = (db: Db, id: number, labels: string[]) =>
  db.update(workItems).set({ labels }).where(eq(workItems.id, id)).run()

/** Moves the Work Item to a Phase and status; a status that waits on nothing clears the wait reason. */
export const setFlow = (
  db: Db,
  id: number,
  status: WorkItemStatus,
  { phase, waitReason = null }: { phase?: PhaseKey; waitReason?: string | null } = {},
) => updateWorkItem(db, id, { status, waitReason, ...(phase && { phase }) })

export const setPreview = (db: Db, id: number, preview: Omit<Preview, 'at'>) =>
  updateWorkItem(db, id, {
    previewUrl: preview.url,
    previewSource: preview.source,
    previewSha: preview.sha,
    previewAt: new Date().toISOString(),
  })
