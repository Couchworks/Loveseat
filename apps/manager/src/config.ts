import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const flag = z
  .enum(['', '0', '1', 'false', 'true'])
  .default('')
  .transform((value) => value === '1' || value === 'true')

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_PATH: z.string().min(1).default('./data/sofa-lite.db'),
    PUBLIC_URL: z.url().optional(),
    WEB_DIST: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().default(''),
    GITHUB_CLIENT_SECRET: z.string().default(''),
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
  })
  .refine((env) => !(env.DEV_LOGIN && env.NODE_ENV === 'production'), {
    message: 'DEV_LOGIN is refused when NODE_ENV=production',
    path: ['DEV_LOGIN'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET), {
    message: 'GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are required when NODE_ENV=production',
    path: ['GITHUB_CLIENT_ID'],
  })

export type Config = {
  production: boolean
  port: number
  databasePath: string
  publicUrl: string
  webDist: string
  github: { clientId: string; clientSecret: string } | null
  allowedLogins: string[]
  devLogin: boolean
}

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
    allowedLogins: e.ALLOWED_GITHUB_LOGINS,
    devLogin: e.DEV_LOGIN,
  }
}
