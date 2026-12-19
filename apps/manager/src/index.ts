import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { openDb } from './db/index.ts'

const config = loadConfig()
const db = openDb(config.databasePath)
const app = createApp(config, db)

serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`Sofa Lite manager on http://localhost:${port}`)
  if (config.devLogin) console.warn('DEV_LOGIN is on: /auth/dev signs anyone in as the dev user.')
  if (!config.github && !config.devLogin) console.warn('Neither GitHub sign-in nor DEV_LOGIN is configured.')
})
