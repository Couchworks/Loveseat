import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { openDb } from './db/index.ts'
import { dockerodeClient } from './executor/dockerode.ts'
import { fakeGitHub } from './github/fake.ts'
import { octokitClient } from './github/octokit.ts'
import { createServices } from './services.ts'

const config = loadConfig()
const db = openDb(config.databasePath)
const github = config.fakeGitHubRepo
  ? fakeGitHub(
      [
        {
          id: 1,
          account: config.fakeGitHubRepo.split('/')[0],
          repos: [config.fakeGitHubRepo],
          archived: [],
          public: [],
        },
      ],
      (line) => console.log(`Fake GitHub: ${line}`),
    ).client
  : config.githubApp && octokitClient(config.githubApp)
const services = createServices(config, db, dockerodeClient(), github)
const app = createApp(config, db, services)

services.intake.recover()
await services.executor.recover()
// Only after the executor recovered: it fails every running Run, and a Triager this starts could already be one.
void services.intake.recheckHeld()

serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(
    `Loveseat manager on http://localhost:${port}, Runs use ${config.workerImages.claude} and ${config.workerImages.codex}`,
  )
  console.log(`Workers reach the MCP server at ${config.workerMcpUrl}`)
  if (config.devLogin) console.warn('DEV_LOGIN is on: /auth/dev signs anyone in as the dev user.')
  if (!config.github && !config.devLogin) console.warn('Neither GitHub sign-in nor DEV_LOGIN is configured.')
  if (config.fakeGitHubRepo)
    console.warn(`FAKE_GITHUB is on: GitHub is faked in memory, with ${config.fakeGitHubRepo}.`)
  else if (!config.githubApp) console.warn('No GitHub App (GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY): Projects are off.')
  if (!config.webhookSecret) console.warn('No GITHUB_WEBHOOK_SECRET: /webhooks/github is off.')
})
