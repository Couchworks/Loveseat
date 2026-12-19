import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

const now = () => new Date().toISOString()

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  githubId: integer('github_id').notNull().unique(),
  login: text('login').notNull(),
  name: text('name'),
  avatarUrl: text('avatar_url'),
  createdAt: text('created_at').notNull().$defaultFn(now),
})

export const sessions = sqliteTable('sessions', {
  /** SHA-256 of the cookie token, so a leaked database does not leak live sessions. */
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull().$defaultFn(now),
  expiresAt: text('expires_at').notNull(),
})

export type UserRow = typeof users.$inferSelect
