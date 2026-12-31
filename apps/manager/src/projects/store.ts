import { filesCommandsOf, type Project, type ProjectFiles } from '@loveseat/shared'
import { eq, inArray, sql } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { contributions, privateFiles, projects, runs, workItems, type ProjectRow } from '../db/schema.ts'

const filesOf = (row: ProjectRow): ProjectFiles | null =>
  row.filesVolume === null
    ? null
    : {
        volume: row.filesVolume,
        ...filesCommandsOf(row.filesVolume),
        list:
          row.filesListedAt === null
            ? null
            : { count: row.filesCount ?? 0, totalBytes: row.filesBytes ?? 0, listedAt: row.filesListedAt },
        listing: row.filesListingSince !== null,
        listProblem: row.filesListProblem,
      }

export const toProject = (row: ProjectRow): Project => ({
  id: row.id,
  key: row.key,
  name: row.name,
  repo: row.repo,
  label: row.label,
  installationId: row.installationId,
  defaultRunnerId: row.defaultRunnerId,
  phaseRunners: row.phaseRunners,
  previews: row.previews,
  privateAttachments: row.privateAttachments,
  privateFiles: row.privateFiles,
  files: filesOf(row),
  createdAt: row.createdAt,
})

export const listProjects = (db: Db) => db.select().from(projects).orderBy(projects.key).all()

export const findProject = (db: Db, id: number) => db.select().from(projects).where(eq(projects.id, id)).get() ?? null

export const findProjectByKey = (db: Db, key: string) =>
  db.select().from(projects).where(eq(projects.key, key)).get() ?? null

export const projectsOfRepo = (db: Db, repo: string) =>
  db
    .select()
    .from(projects)
    .where(sql`lower(${projects.repo}) = ${repo.toLowerCase()}`)
    .all()

/** The columns that describe the volume's files as last listed. */
type FilesListColumns = 'filesCount' | 'filesBytes' | 'filesListedAt' | 'filesListingSince' | 'filesListProblem'

type Defaulted = 'previews' | 'phaseRunners' | 'privateAttachments' | 'privateFiles' | 'filesVolume'

export type NewProject = Omit<ProjectRow, 'id' | 'nextItemNumber' | 'createdAt' | Defaulted | FilesListColumns> &
  Partial<Pick<ProjectRow, Defaulted>>

export const createProject = (db: Db, project: NewProject) => db.insert(projects).values(project).returning().get()

export const updateProject = (
  db: Db,
  id: number,
  fields: Partial<
    Pick<
      ProjectRow,
      | 'name'
      | 'label'
      | 'defaultRunnerId'
      | 'phaseRunners'
      | 'previews'
      | 'privateAttachments'
      | 'privateFiles'
      | 'filesVolume'
      | FilesListColumns
    >
  >,
) => db.update(projects).set(fields).where(eq(projects.id, id)).returning().get()

/** Points the Project at another volume, forgetting the list of the files in the old one. */
export function useFilesVolume(db: Db, id: number, filesVolume: string) {
  return db.transaction(() => {
    db.delete(privateFiles).where(eq(privateFiles.projectId, id)).run()
    return updateProject(db, id, {
      privateFiles: true,
      filesVolume,
      filesCount: null,
      filesBytes: null,
      filesListedAt: null,
      filesListingSince: null,
      filesListProblem: null,
    })
  })
}

/** Drops a deleted Runner from every Project's Runners per Phase, so those Phases go back to the default. */
export function unpinRunner(db: Db, runnerId: number) {
  for (const project of listProjects(db)) {
    const pinned = Object.entries(project.phaseRunners).filter(([, id]) => id !== runnerId)
    if (pinned.length < Object.keys(project.phaseRunners).length) {
      updateProject(db, project.id, { phaseRunners: Object.fromEntries(pinned) })
    }
  }
}

const runsOfProject = (db: Db, projectId: number) =>
  db
    .select({ id: runs.id, status: runs.status })
    .from(runs)
    .innerJoin(workItems, eq(workItems.id, runs.workItemId))
    .where(eq(workItems.projectId, projectId))
    .all()

export const hasActiveRuns = (db: Db, projectId: number) =>
  runsOfProject(db, projectId).some((run) => run.status === 'queued' || run.status === 'running')

/** Deletes the Project with its Work Items, Questions and Contributions; its Runs stay, without their Work Item. */
export function deleteProject(db: Db, projectId: number) {
  // better-sqlite3 runs the transaction on the one connection, so the queries inside may use `db`.
  db.transaction(() => {
    const runIds = runsOfProject(db, projectId).map((run) => run.id)
    if (runIds.length > 0) {
      db.delete(contributions).where(inArray(contributions.runId, runIds)).run()
      db.update(runs).set({ workItemId: null }).where(inArray(runs.id, runIds)).run()
    }
    db.delete(projects).where(eq(projects.id, projectId)).run()
  })
}

export function takeItemNumber(db: Db, projectId: number) {
  const row = db
    .update(projects)
    .set({ nextItemNumber: sql`${projects.nextItemNumber} + 1` })
    .where(eq(projects.id, projectId))
    .returning({ next: projects.nextItemNumber })
    .get()
  return row!.next - 1
}
