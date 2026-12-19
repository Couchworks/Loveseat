import type { User } from '@sofa-lite/shared'
import type { Db } from './db/index.ts'
import { users, type UserRow } from './db/schema.ts'

export type GitHubProfile = { id: number; login: string; name: string | null; avatar_url: string | null }

export function upsertUser(db: Db, profile: GitHubProfile): UserRow {
  const fields = { login: profile.login, name: profile.name, avatarUrl: profile.avatar_url }
  return db
    .insert(users)
    .values({ githubId: profile.id, ...fields })
    .onConflictDoUpdate({ target: users.githubId, set: fields })
    .returning()
    .get()
}

export const toUser = (row: UserRow): User => ({
  id: row.id,
  githubId: row.githubId,
  login: row.login,
  name: row.name,
  avatarUrl: row.avatarUrl,
  createdAt: row.createdAt,
})
