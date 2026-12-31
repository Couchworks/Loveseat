import { readFileSync } from 'node:fs'
import type { Level, Vendor } from '@loveseat/shared'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const flag = z
  .enum(['', '0', '1', 'false', 'true'])
  .default('')
  .transform((value) => value === '1' || value === 'true')

// Both CLIs take these words; an empty value leaves the CLI's own default.
const effort = z.enum(['', 'low', 'medium', 'high', 'xhigh', 'max'])

const bytesPerUnit = { m: 1024 ** 2, g: 1024 ** 3 }

const memorySize = z
  .string()
  .regex(/^([1-9]\d*[mg])?$/i, 'Use a whole number of megabytes or gigabytes, such as 512m or 4g')
  .default('')
  .transform((value) =>
    value ? parseInt(value, 10) * bytesPerUnit[value.slice(-1).toLowerCase() as keyof typeof bytesPerUnit] : null,
  )

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_PATH: z.string().min(1).default('./data/loveseat.db'),
    PUBLIC_URL: z.url().optional(),
    WEB_DIST: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().default(''),
    GITHUB_CLIENT_SECRET: z.string().default(''),
    GITHUB_APP_ID: z.string().default(''),
    GITHUB_APP_PRIVATE_KEY: z.string().default(''),
    GITHUB_WEBHOOK_SECRET: z.string().default(''),
    FAKE_GITHUB: z
      .string()
      .regex(/^([\w.-]+\/[\w.-]+)?$/, 'Use owner/name')
      .default(''),
    ALLOWED_GITHUB_LOGINS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((login) => login.trim().toLowerCase())
          .filter(Boolean),
      ),
    DEV_LOGIN: flag,
    WORKER_IMAGE: z.string().min(1).default('loveseat-worker-claude'),
    WORKER_IMAGE_CLAUDE: z.string().default(''),
    WORKER_IMAGE_CODEX: z.string().min(1).default('loveseat-worker-codex'),
    MODEL_EASY: z.string().min(1).default('haiku'),
    MODEL_MEDIUM: z.string().min(1).default('sonnet'),
    MODEL_HARD: z.string().min(1).default('opus'),
    MODEL_CLAUDE_EASY: z.string().default(''),
    MODEL_CLAUDE_MEDIUM: z.string().default(''),
    MODEL_CLAUDE_HARD: z.string().default(''),
    // The newest model of each of Codex's families: Terra for light work, Sol for everyday work, Astra for the hardest.
    MODEL_CODEX_EASY: z.string().min(1).default('gpt-6.1-terra'),
    MODEL_CODEX_MEDIUM: z.string().min(1).default('gpt-6.2-sol'),
    MODEL_CODEX_HARD: z.string().min(1).default('gpt-6.3-astra'),
    EFFORT_CLAUDE_EASY: effort.default('low'),
    EFFORT_CLAUDE_MEDIUM: effort.default('medium'),
    EFFORT_CLAUDE_HARD: effort.default('high'),
    EFFORT_CODEX_EASY: effort.default('low'),
    EFFORT_CODEX_MEDIUM: effort.default('medium'),
    EFFORT_CODEX_HARD: effort.default('high'),
    // Where the forwarder sends a Run's model traffic with its Runner's API key; tests point them elsewhere.
    FORWARD_ANTHROPIC_URL: z.url().default('https://api.anthropic.com'),
    FORWARD_OPENAI_URL: z.url().default('https://api.openai.com'),
    WORKER_MCP_URL: z.union([z.literal(''), z.url()]).default(''),
    WORKER_NETWORK: z.string().default(''),
    WORKER_MEMORY: memorySize,
    GITHUB_TOKEN: z.string().default(''),
    SECRET_KEY: z.string().default(''),
    ARTIFACTS_URL: z.union([z.literal(''), z.url()]).default(''),
    WORKER_ARTIFACTS_URL: z.union([z.literal(''), z.url()]).default(''),
    ARTIFACTS_SIGNING_SECRET: z.string().default(''),
    PREVIEW_HOST_SUFFIX: z
      .string()
      .regex(/^[.-]([a-z0-9-]+\.)*[a-z0-9-]+$/i, 'Use a suffix that starts with . or -, such as -preview.example.com')
      .or(z.literal(''))
      .default(''),
    PREVIEW_ACCESS_CLIENT_ID: z.string().default(''),
    PREVIEW_ACCESS_CLIENT_SECRET: z.string().default(''),
    WORKER_ENV: z
      .string()
      .default('')
      .transform((value) =>
        Object.fromEntries(
          value
            .split(',')
            .map((pair) => pair.trim().split('='))
            .filter(([key, ...rest]) => key && rest.length > 0)
            .map(([key, ...rest]) => [key, rest.join('=')]),
        ),
      ),
  })
  .refine((env) => !(env.DEV_LOGIN && env.NODE_ENV === 'production'), {
    message: 'DEV_LOGIN is refused when NODE_ENV=production',
    path: ['DEV_LOGIN'],
  })
  .refine((env) => !(env.FAKE_GITHUB && env.NODE_ENV === 'production'), {
    message: 'FAKE_GITHUB is refused when NODE_ENV=production',
    path: ['FAKE_GITHUB'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET), {
    message: 'GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are required when NODE_ENV=production',
    path: ['GITHUB_CLIENT_ID'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.SECRET_KEY.length >= 16, {
    message: 'SECRET_KEY (at least 16 characters) is required when NODE_ENV=production',
    path: ['SECRET_KEY'],
  })

export type Config = {
  production: boolean
  port: number
  databasePath: string
  publicUrl: string
  webDist: string
  github: { clientId: string; clientSecret: string } | null
  githubApp: { appId: string; privateKey: string } | null
  /** Dev only: a repository an in-memory GitHub pretends to have the App installed on. */
  fakeGitHubRepo: string | null
  webhookSecret: string | null
  allowedLogins: string[]
  devLogin: boolean
  workerImages: Record<Vendor, string>
  models: Record<Vendor, Record<Level, string>>
  /** The reasoning effort of each Level, per vendor; null leaves the CLI's default. */
  efforts: Record<Vendor, Record<Level, string | null>>
  /** The vendors' API origins the forwarder passes a Run's requests to. */
  forwardTo: Record<Vendor, string>
  workerMcpUrl: string
  workerNetwork: string | null
  /** The most memory a Run's container may use, in bytes; null sets no limit. */
  workerMemory: number | null
  githubToken: string | null
  secretKey: string
  workerEnv: Record<string, string>
  /** The artifacts Worker; without it, Runs attach nothing and Showcase is skipped. */
  artifacts: ArtifactsConfig | null
}

export type ArtifactsConfig = {
  /** Public base URL, as browsers and GitHub reach it. */
  url: string
  /** The same Worker as worker containers reach it. */
  workerUrl: string
  signingSecret: string
  /** Previews answer at `<branch slug>--<project><previewHostSuffix>`; null turns uploaded previews off. */
  previewHostSuffix: string | null
  /** A Cloudflare Access service token for previews behind Access, which Showcase Runs send to preview hosts. */
  previewAccess: PreviewAccess | null
}

export type PreviewAccess = { clientId: string; clientSecret: string }

const devSecretKey = 'loveseat-development-only-secret'

// Accepts the PEM itself (with real or escaped newlines) or a path to it.
const privateKeyOf = (value: string) =>
  value.includes('-----BEGIN') ? value.replaceAll('\\n', '\n') : readFileSync(value, 'utf8')

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env)
  if (!parsed.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`)
  }
  const e = parsed.data
  return {
    production: e.NODE_ENV === 'production',
    port: e.PORT,
    databasePath: e.DATABASE_PATH,
    publicUrl: (e.PUBLIC_URL ?? `http://localhost:${e.PORT}`).replace(/\/$/, ''),
    webDist: e.WEB_DIST ?? fileURLToPath(new URL('../../web/dist', import.meta.url)),
    github:
      e.GITHUB_CLIENT_ID && e.GITHUB_CLIENT_SECRET
        ? { clientId: e.GITHUB_CLIENT_ID, clientSecret: e.GITHUB_CLIENT_SECRET }
        : null,
    githubApp:
      e.GITHUB_APP_ID && e.GITHUB_APP_PRIVATE_KEY
        ? { appId: e.GITHUB_APP_ID, privateKey: privateKeyOf(e.GITHUB_APP_PRIVATE_KEY) }
        : null,
    fakeGitHubRepo: e.FAKE_GITHUB || null,
    webhookSecret: e.GITHUB_WEBHOOK_SECRET || null,
    allowedLogins: e.ALLOWED_GITHUB_LOGINS,
    devLogin: e.DEV_LOGIN,
    workerImages: { claude: e.WORKER_IMAGE_CLAUDE || e.WORKER_IMAGE, codex: e.WORKER_IMAGE_CODEX },
    models: {
      claude: {
        easy: e.MODEL_CLAUDE_EASY || e.MODEL_EASY,
        medium: e.MODEL_CLAUDE_MEDIUM || e.MODEL_MEDIUM,
        hard: e.MODEL_CLAUDE_HARD || e.MODEL_HARD,
      },
      codex: { easy: e.MODEL_CODEX_EASY, medium: e.MODEL_CODEX_MEDIUM, hard: e.MODEL_CODEX_HARD },
    },
    efforts: {
      claude: {
        easy: e.EFFORT_CLAUDE_EASY || null,
        medium: e.EFFORT_CLAUDE_MEDIUM || null,
        hard: e.EFFORT_CLAUDE_HARD || null,
      },
      codex: {
        easy: e.EFFORT_CODEX_EASY || null,
        medium: e.EFFORT_CODEX_MEDIUM || null,
        hard: e.EFFORT_CODEX_HARD || null,
      },
    },
    forwardTo: {
      claude: e.FORWARD_ANTHROPIC_URL.replace(/\/$/, ''),
      codex: e.FORWARD_OPENAI_URL.replace(/\/$/, ''),
    },
    workerMcpUrl: e.WORKER_MCP_URL || `http://host.docker.internal:${e.PORT}/mcp`,
    workerNetwork: e.WORKER_NETWORK || null,
    workerMemory: e.WORKER_MEMORY,
    githubToken: e.GITHUB_TOKEN || null,
    secretKey: e.SECRET_KEY || devSecretKey,
    workerEnv: e.WORKER_ENV,
    artifacts:
      e.ARTIFACTS_URL && e.ARTIFACTS_SIGNING_SECRET
        ? {
            url: e.ARTIFACTS_URL.replace(/\/$/, ''),
            workerUrl: (e.WORKER_ARTIFACTS_URL || e.ARTIFACTS_URL).replace(/\/$/, ''),
            signingSecret: e.ARTIFACTS_SIGNING_SECRET,
            previewHostSuffix: e.PREVIEW_HOST_SUFFIX.toLowerCase() || null,
            previewAccess:
              e.PREVIEW_ACCESS_CLIENT_ID && e.PREVIEW_ACCESS_CLIENT_SECRET
                ? { clientId: e.PREVIEW_ACCESS_CLIENT_ID, clientSecret: e.PREVIEW_ACCESS_CLIENT_SECRET }
                : null,
          }
        : null,
  }
}
