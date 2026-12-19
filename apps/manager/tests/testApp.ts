import { createApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { openDb } from '../src/db/index.ts'
import type { DockerClient } from '../src/executor/docker.ts'
import { createExecutor } from '../src/executor/executor.ts'
import { createLive } from '../src/runs/live.ts'
import { fakeDocker } from './fakeDocker.ts'

export function testApp(env: NodeJS.ProcessEnv = {}, docker: DockerClient = fakeDocker().client) {
  const config = loadConfig({
    NODE_ENV: 'test',
    DEV_LOGIN: '1',
    GITHUB_CLIENT_ID: 'client-id',
    GITHUB_CLIENT_SECRET: 'client-secret',
    WEB_DIST: '/nonexistent',
    ...env,
  })
  const db = openDb(':memory:')
  const live = createLive()
  const executor = createExecutor({ db, docker, live, config })
  return { db, config, executor, app: createApp(config, db, { executor, live }) }
}

export const cookieFrom = (response: Response, name: string) =>
  response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.split(';')[0]
