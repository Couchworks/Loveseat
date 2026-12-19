import type { Installation } from '@sofa-lite/shared'
import { eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { installations } from '../db/schema.ts'

const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export const listInstallations = (db: Db): Installation[] =>
  db
    .select({ id: installations.id, account: installations.account, repos: installations.repos })
    .from(installations)
    .orderBy(installations.account)
    .all()

export function saveInstallation(db: Db, installation: Installation) {
  const fields = { account: installation.account, repos: installation.repos, updatedAt: new Date().toISOString() }
  db.insert(installations)
    .values({ id: installation.id, ...fields })
    .onConflictDoUpdate({ target: installations.id, set: fields })
    .run()
}

export function changeRepos(db: Db, id: number, account: string, added: string[], removed: string[]) {
  const known = listInstallations(db).find((installation) => installation.id === id)
  const kept = (known?.repos ?? []).filter((repo) => !removed.some((gone) => sameRepo(gone, repo)))
  saveInstallation(db, { id, account, repos: [...new Set([...kept, ...added])].sort() })
}

export const deleteInstallation = (db: Db, id: number) => db.delete(installations).where(eq(installations.id, id)).run()

export function replaceInstallations(db: Db, all: Installation[]) {
  const updatedAt = new Date().toISOString()
  db.transaction((tx) => {
    tx.delete(installations).run()
    if (all.length > 0)
      tx.insert(installations)
        .values(all.map((one) => ({ ...one, updatedAt })))
        .run()
  })
}

export const installationOfRepo = (db: Db, repo: string) =>
  listInstallations(db).find((installation) => installation.repos.some((known) => sameRepo(known, repo))) ?? null
