import type { TranscriptEntry } from '@sofa-lite/shared'
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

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

export const runners = sqliteTable('runners', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  vendor: text('vendor', { enum: ['claude'] })
    .notNull()
    .default('claude'),
  authKind: text('auth_kind', { enum: ['api_key', 'subscription'] }).notNull(),
  /** AES-256-GCM sealed; see secretBox.ts. */
  apiKey: text('api_key'),
  concurrency: integer('concurrency').notNull().default(1),
  createdAt: text('created_at').notNull().$defaultFn(now),
})

export const runs = sqliteTable(
  'runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runnerId: integer('runner_id').references(() => runners.id, { onDelete: 'set null' }),
    repo: text('repo').notNull(),
    branch: text('branch').notNull(),
    prompt: text('prompt').notNull(),
    model: text('model').notNull(),
    status: text('status', { enum: ['queued', 'running', 'succeeded', 'failed', 'cancelled'] })
      .notNull()
      .default('queued'),
    containerId: text('container_id'),
    exitCode: integer('exit_code'),
    error: text('error'),
    costUsd: real('cost_usd'),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    durationMs: integer('duration_ms'),
    createdAt: text('created_at').notNull().$defaultFn(now),
    startedAt: text('started_at'),
    endedAt: text('ended_at'),
  },
  (table) => [index('runs_status').on(table.status)],
)

export const runEvents = sqliteTable(
  'run_events',
  {
    runId: integer('run_id')
      .notNull()
      .references(() => runs.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    at: text('at').notNull(),
    entry: text('entry', { mode: 'json' }).$type<TranscriptEntry>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.runId, table.seq] })],
)

export type RunnerRow = typeof runners.$inferSelect
export type RunRow = typeof runs.$inferSelect
