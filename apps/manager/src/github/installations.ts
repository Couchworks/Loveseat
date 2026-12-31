import type { Installation } from '@loveseat/shared'
import { eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { installations } from '../db/schema.ts'

const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export const listInstallations = (db: Db): Installation[] =>
  db
    .select({
      id: installations.id,
      account: installations.account,
      repos: installations.repos,
      archived: installations.archived,
      public: installations.public,
    })
    .from(installations)
    .orderBy(installations.account)
    .all()

export function saveInstallation(db: Db, installation: Installation) {
  const fields = {
    account: installation.account,
    repos: installation.repos,
    archived: installation.archived,
    public: installation.public,
    updatedAt: new Date().toISOString(),
  }
  db.insert(installations)
    .values({ id: installation.id, ...fields })
    .onConflictDoUpdate({ target: installations.id, set: fields })
    .run()
}

const findInstallation = (db: Db, id: number) => listInstallations(db).find((installation) => installation.id === id)

/** The archived repos stored for installation `id` that are still among `repos`; webhooks can't tell. */
export const knownArchived = (db: Db, id: number, repos: string[]) =>
  (findInstallation(db, id)?.archived ?? []).filter((archived) => repos.some((repo) => sameRepo(repo, archived)))

/** The public repos stored for installation `id` that are still among `repos`; webhooks can't tell either. */
export const knownPublic = (db: Db, id: number, repos: string[]) =>
  (findInstallation(db, id)?.public ?? []).filter((known) => repos.some((repo) => sameRepo(repo, known)))

export function changeRepos(db: Db, id: number, account: string, added: string[], removed: string[]) {
  const kept = (findInstallation(db, id)?.repos ?? []).filter((repo) => !removed.some((gone) => sameRepo(gone, repo)))
  const repos = [...new Set([...kept, ...added])].sort()
  saveInstallation(db, {
    id,
    account,
    repos,
    archived: knownArchived(db, id, repos),
    public: knownPublic(db, id, repos),
  })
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
