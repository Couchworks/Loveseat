import { createApp } from '../src/app.ts'
import type { ArtifactsClient } from '../src/artifacts/client.ts'
import { loadConfig } from '../src/config.ts'
import { openDb } from '../src/db/index.ts'
import type { DockerClient } from '../src/executor/docker.ts'
import type { GitHubClient } from '../src/github/client.ts'
import { createServices } from '../src/services.ts'
import { fakeDocker } from './fakeDocker.ts'

export const webhookSecret = 'test-webhook-secret'

export function testApp(
  env: NodeJS.ProcessEnv = {},
  docker: DockerClient = fakeDocker().client,
  github: GitHubClient | null = null,
  artifacts?: ArtifactsClient,
) {
  const config = loadConfig({
    NODE_ENV: 'test',
    DEV_LOGIN: '1',
    GITHUB_CLIENT_ID: 'client-id',
    GITHUB_CLIENT_SECRET: 'client-secret',
    GITHUB_WEBHOOK_SECRET: webhookSecret,
    PUBLIC_URL: 'https://loveseat.test',
    WEB_DIST: '/nonexistent',
    ...env,
  })
  const db = openDb(':memory:')
  const services = createServices(config, db, docker, github, artifacts)
  return { db, config, services, executor: services.executor, app: createApp(config, db, services) }
}

export const cookieFrom = (response: Response, name: string) =>
  response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.split(';')[0]

export async function signIn(app: ReturnType<typeof testApp>['app']) {
  const cookie = cookieFrom(await app.request('/auth/dev'), 'loveseat_session')!
  const send = async (method: string, path: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { cookie, ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  return { cookie, send }
}
