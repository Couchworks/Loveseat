import { and, eq, isNotNull } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { privateFiles, projects } from '../db/schema.ts'

export type ListedFile = { path: string; size: number; sha: string }

// SQLite caps the parameters of one statement.
const rowsPerInsert = 500

export const filesOfProject = (db: Db, projectId: number) =>
  db.select().from(privateFiles).where(eq(privateFiles.projectId, projectId)).all()

const ofVolume = (projectId: number, volume: string) =>
  and(eq(projects.id, projectId), eq(projects.filesVolume, volume))

export function startListing(db: Db, projectId: number) {
  db.update(projects).set({ filesListingSince: new Date().toISOString() }).where(eq(projects.id, projectId)).run()
}

/** A listing a restart cut off will never end. */
export function forgetListings(db: Db) {
  db.update(projects).set({ filesListingSince: null }).where(isNotNull(projects.filesListingSince)).run()
}

/** Keeps the listing unless the Project has moved to another volume meanwhile, whose files these aren't. */
export function storeListing(db: Db, projectId: number, volume: string, files: ListedFile[], problem: string | null) {
  db.transaction(() => {
    const updated = db
      .update(projects)
      .set({
        filesCount: files.length,
        filesBytes: files.reduce((total, file) => total + file.size, 0),
        filesListedAt: new Date().toISOString(),
        filesListingSince: null,
        filesListProblem: problem,
      })
      .where(ofVolume(projectId, volume))
      .returning({ id: projects.id })
      .get()
    if (!updated) return
    db.delete(privateFiles).where(eq(privateFiles.projectId, projectId)).run()
    for (let at = 0; at < files.length; at += rowsPerInsert) {
      const rows = files.slice(at, at + rowsPerInsert)
      db.insert(privateFiles)
        .values(rows.map(({ path, size, sha }) => ({ projectId, path, size, blobSha: sha })))
        .run()
    }
  })
}

/** Keeps the files as last listed: an unfinished listing may leave some out. */
export function failListing(db: Db, projectId: number, volume: string, problem: string) {
  db.update(projects)
    .set({ filesListingSince: null, filesListProblem: problem })
    .where(ofVolume(projectId, volume))
    .run()
}
