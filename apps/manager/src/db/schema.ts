import type {
  Decision,
  PhaseKey,
  Part,
  Persona,
  Level,
  PhaseRunners,
  ProjectPreviews,
  PhaseRunStatus,
  Severity,
  Skill,
  Step,
  Track,
  TranscriptEntry,
  Preview,
  SignInState,
  Vendor,
  WorkItemKind,
  WorkItemStatus,
} from '@loveseat/shared'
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
  vendor: text('vendor').$type<Vendor>().notNull().default('claude'),
  authKind: text('auth_kind', { enum: ['api_key', 'subscription'] }).notNull(),
  /** AES-256-GCM sealed; see secretBox.ts. */
  apiKey: text('api_key'),
  /** The Docker volume a subscription Runner is signed in on; random, so two databases never share one. */
  volumeName: text('volume_name'),
  concurrency: integer('concurrency').notNull().default(1),
  /** What the last check of a subscription Runner's volume found. */
  signInState: text('sign_in_state').$type<SignInState>(),
  signInExpiresAt: text('sign_in_expires_at'),
  signInCheckedAt: text('sign_in_checked_at'),
  createdAt: text('created_at').notNull().$defaultFn(now),
})

export const runs = sqliteTable(
  'runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runnerId: integer('runner_id').references(() => runners.id, { onDelete: 'set null' }),
    workItemId: integer('work_item_id').references(() => workItems.id, { onDelete: 'set null' }),
    phaseRunId: integer('phase_run_id').references(() => phaseRuns.id, { onDelete: 'set null' }),
    role: text('role'),
    /** The name of the Persona that shaped its Agent, or that joined the Panel as it. */
    persona: text('persona'),
    step: text('step').$type<Step>(),
    /** The Part of a split Implement it builds, and that Part's title. */
    part: integer('part'),
    partTitle: text('part_title'),
    /** SHA-256 of the Run's MCP bearer token; the token works only while the Run is running. */
    mcpTokenHash: text('mcp_token_hash'),
    repo: text('repo').notNull(),
    branch: text('branch').notNull(),
    prompt: text('prompt').notNull(),
    /** Its Runner's vendor when it was queued, so it outlives the Runner. */
    vendor: text('vendor').$type<Vendor>().notNull().default('claude'),
    model: text('model').notNull(),
    /** The Agent's Level; null for an ad-hoc Run. */
    level: text('level').$type<Level>(),
    /** The reasoning effort the Level mapped to when it was queued; null leaves the CLI's default. */
    effort: text('effort'),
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
  // Only the refresh from GitHub's API sets this: webhook payloads don't say whether a repo is archived.
  archived: text('archived', { mode: 'json' }).$type<string[]>().notNull().default([]),
  // Only the refresh from GitHub's API sets this either; a repo missing from it counts as private.
  public: text('public', { mode: 'json' }).$type<string[]>().notNull().default([]),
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
  /** Runners pinned to Phases, overriding the default; deleting a Runner removes it from here. */
  phaseRunners: text('phase_runners', { mode: 'json' }).$type<PhaseRunners>().notNull().default({}),
  previews: text('previews').$type<ProjectPreviews>().notNull().default('build'),
  privateAttachments: integer('private_attachments', { mode: 'boolean' }).notNull().default(false),
  nextItemNumber: integer('next_item_number').notNull().default(1),
  privateFiles: integer('private_files', { mode: 'boolean' }).notNull().default(false),
  /** Kept when private files are turned off, so turning them on again brings the same files back. */
  filesVolume: text('files_volume'),
  filesCount: integer('files_count'),
  filesBytes: integer('files_bytes'),
  filesListedAt: text('files_listed_at'),
  /** Set while the volume's files are being listed. */
  filesListingSince: text('files_listing_since'),
  filesListProblem: text('files_list_problem'),
  createdAt: text('created_at').notNull().$defaultFn(now),
})

/** Site-wide settings, in one row with id 1; a missing row reads as no setting. */
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  /** The Runner of every Project whose `defaultRunnerId` is null. */
  defaultRunnerId: integer('default_runner_id').references(() => runners.id, { onDelete: 'set null' }),
})

/** The files in a Project's private files volume as last listed, by their Git blob hash. */
export const privateFiles = sqliteTable(
  'private_files',
  {
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    size: integer('size').notNull(),
    blobSha: text('blob_sha').notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.path] })],
)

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
    /** The issue's labels, as far as people with write access changed them since it was created. */
    labels: text('labels', { mode: 'json' }).$type<string[]>().notNull().default([]),
    phase: text('phase').$type<PhaseKey>().notNull().default('triage'),
    status: text('status').$type<WorkItemStatus>().notNull().default('running'),
    waitReason: text('wait_reason'),
    /** Whether it runs a skill, fixed when it is created because that decides whether Triage runs. */
    kind: text('kind').$type<WorkItemKind>().notNull().default('change'),
    track: text('track').$type<Track>(),
    reviewLoop: integer('review_loop').notNull().default(0),
    prNumber: integer('pr_number'),
    prUrl: text('pr_url'),
    prMerged: integer('pr_merged', { mode: 'boolean' }).notNull().default(false),
    reportCommentId: integer('report_comment_id'),
    previewUrl: text('preview_url'),
    previewSource: text('preview_source').$type<Preview['source']>(),
    previewSha: text('preview_sha'),
    previewAt: text('preview_at'),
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
    outcome: text('outcome').notNull(),
    fields: text('fields', { mode: 'json' }).$type<Record<string, unknown>>().notNull().default({}),
    createdAt: text('created_at').notNull().$defaultFn(now),
  },
  (table) => [index('contributions_run').on(table.runId)],
)

/** One attempt at a Phase of a Work Item, and how far its Pattern got. */
export const phaseRuns = sqliteTable(
  'phase_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    workItemId: integer('work_item_id')
      .notNull()
      .references(() => workItems.id, { onDelete: 'cascade' }),
    phase: text('phase').$type<PhaseKey>().notNull(),
    attempt: integer('attempt').notNull().default(1),
    status: text('status').$type<PhaseRunStatus>().notNull().default('running'),
    step: text('step').$type<Step>().notNull().default('lead'),
    loop: integer('loop').notNull().default(0),
    note: text('note'),
    noteBy: text('note_by'),
    skippedReason: text('skipped_reason'),
    decidedBy: text('decided_by'),
    /** The Parts an Implement attempt builds, frozen from the approved Plan when it started; null when it isn't split. */
    parts: text('parts', { mode: 'json' }).$type<Part[]>(),
    /**
     * Set until the attempt has decided whether it is skipped and chosen its Persona, which may wait on GitHub; `forced`
     * runs it even when it would be skipped.
     */
    starting: text('starting').$type<'unless_skipped' | 'forced'>(),
    /** The Persona chosen when the attempt started, frozen so that a Retry keeps it. */
    persona: text('persona', { mode: 'json' }).$type<Persona>(),
    /** What the Report says about Personas passed over, unknown or unread, a line each. */
    personaNote: text('persona_note'),
    /** The skill a skill Work Item's Implement attempt runs, frozen when it started so that a Retry keeps it. */
    skill: text('skill', { mode: 'json' }).$type<Skill>(),
    startedAt: text('started_at').notNull().$defaultFn(now),
    /** Set once its Pattern is through, before any Gate. */
    completedAt: text('completed_at'),
    endedAt: text('ended_at'),
  },
  (table) => [index('phase_runs_work_item').on(table.workItemId)],
)

export const findings = sqliteTable(
  'findings',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    workItemId: integer('work_item_id')
      .notNull()
      .references(() => workItems.id, { onDelete: 'cascade' }),
    phaseRunId: integer('phase_run_id')
      .notNull()
      .references(() => phaseRuns.id, { onDelete: 'cascade' }),
    runId: integer('run_id')
      .notNull()
      .references(() => runs.id, { onDelete: 'cascade' }),
    loop: integer('loop').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    severity: text('severity').$type<Severity>().notNull(),
    file: text('file'),
    line: integer('line'),
    decision: text('decision').$type<Decision>(),
    reason: text('reason'),
  },
  (table) => [index('findings_work_item').on(table.workItemId)],
)

export type ProjectRow = typeof projects.$inferSelect
export type WorkItemRow = typeof workItems.$inferSelect
export type QuestionRow = typeof questions.$inferSelect
export type ContributionRow = typeof contributions.$inferSelect
export type PhaseRunRow = typeof phaseRuns.$inferSelect
export type FindingRow = typeof findings.$inferSelect

/** A file a Run uploaded to the artifacts Worker and listed when it finished, such as a screenshot. */
export const attachments = sqliteTable(
  'attachments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runId: integer('run_id')
      .notNull()
      .references(() => runs.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    url: text('url').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    createdAt: text('created_at').notNull().$defaultFn(now),
  },
  (table) => [uniqueIndex('attachments_run_name').on(table.runId, table.name)],
)

export type AttachmentRow = typeof attachments.$inferSelect
