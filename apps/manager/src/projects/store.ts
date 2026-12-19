import type { Project } from '@sofa-lite/shared'
import { eq, sql } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { projects, type ProjectRow } from '../db/schema.ts'

export const toProject = (row: ProjectRow): Project => ({
  id: row.id,
  key: row.key,
  name: row.name,
  repo: row.repo,
  label: row.label,
  installationId: row.installationId,
  defaultRunnerId: row.defaultRunnerId,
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

export type NewProject = Omit<ProjectRow, 'id' | 'nextItemNumber' | 'createdAt'>

export const createProject = (db: Db, project: NewProject) => db.insert(projects).values(project).returning().get()

export function takeItemNumber(db: Db, projectId: number) {
  const row = db
    .update(projects)
    .set({ nextItemNumber: sql`${projects.nextItemNumber} + 1` })
    .where(eq(projects.id, projectId))
    .returning({ next: projects.nextItemNumber })
    .get()
  return row!.next - 1
}
