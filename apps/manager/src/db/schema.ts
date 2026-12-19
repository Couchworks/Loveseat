import type { ContributionOutcome, TranscriptEntry, WorkItemState } from '@sofa-lite/shared'
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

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
  /** The Docker volume a subscription Runner is signed in on; random, so two databases never share one. */
  volumeName: text('volume_name'),
  concurrency: integer('concurrency').notNull().default(1),
  createdAt: text('created_at').notNull().$defaultFn(now),
})

export const runs = sqliteTable(
  'runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runnerId: integer('runner_id').references(() => runners.id, { onDelete: 'set null' }),
    workItemId: integer('work_item_id').references(() => workItems.id, { onDelete: 'set null' }),
    /** SHA-256 of the Run's MCP bearer token; the token works only while the Run is running. */
    mcpTokenHash: text('mcp_token_hash'),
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
  (table) => [
    index('runs_status').on(table.status),
    index('runs_work_item').on(table.workItemId),
    uniqueIndex('runs_mcp_token').on(table.mcpTokenHash),
  ],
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

export const installations = sqliteTable('installations', {
  /** GitHub's installation id. */
  id: integer('id').primaryKey(),
  account: text('account').notNull(),
  repos: text('repos', { mode: 'json' }).$type<string[]>().notNull(),
  updatedAt: text('updated_at').notNull().$defaultFn(now),
})

export const projects = sqliteTable('projects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  name: text('name').notNull(),
  repo: text('repo').notNull(),
  label: text('label').notNull().default('sofa'),
  installationId: integer('installation_id').notNull(),
  defaultRunnerId: integer('default_runner_id').references(() => runners.id, { onDelete: 'set null' }),
  nextItemNumber: integer('next_item_number').notNull().default(1),
  createdAt: text('created_at').notNull().$defaultFn(now),
})

export const workItems = sqliteTable(
  'work_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    key: text('key').notNull().unique(),
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    issueNumber: integer('issue_number').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    state: text('state').$type<WorkItemState>().notNull().default('open'),
    reportCommentId: integer('report_comment_id'),
    createdAt: text('created_at').notNull().$defaultFn(now),
    updatedAt: text('updated_at').notNull().$defaultFn(now),
  },
  (table) => [uniqueIndex('work_items_issue').on(table.projectId, table.issueNumber)],
)

export const questions = sqliteTable(
  'questions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    workItemId: integer('work_item_id')
      .notNull()
      .references(() => workItems.id, { onDelete: 'cascade' }),
    runId: integer('run_id').references(() => runs.id, { onDelete: 'set null' }),
    text: text('text').notNull(),
    issueCommentId: integer('issue_comment_id'),
    answer: text('answer'),
    answeredBy: text('answered_by'),
    answeredAt: text('answered_at'),
    /** Set when its issue closes unanswered; a closed Question takes no answer. */
    closedAt: text('closed_at'),
    askedAt: text('asked_at').notNull().$defaultFn(now),
  },
  (table) => [index('questions_work_item').on(table.workItemId)],
)

export const contributions = sqliteTable(
  'contributions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runId: integer('run_id')
      .notNull()
      .references(() => runs.id, { onDelete: 'cascade' }),
    markdown: text('markdown').notNull(),
    outcome: text('outcome').$type<ContributionOutcome>().notNull(),
    createdAt: text('created_at').notNull().$defaultFn(now),
  },
  (table) => [index('contributions_run').on(table.runId)],
)

export type ProjectRow = typeof projects.$inferSelect
export type WorkItemRow = typeof workItems.$inferSelect
export type QuestionRow = typeof questions.$inferSelect
export type ContributionRow = typeof contributions.$inferSelect
