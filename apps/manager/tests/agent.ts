import { createHmac } from 'node:crypto'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { testApp } from './testApp.ts'
import { webhookSecret } from './testApp.ts'

type App = ReturnType<typeof testApp>['app']

/** Connects to /mcp the way the worker's Claude Code does, with the Run's bearer token. */
export async function connectAgent(app: App, token: string) {
  const client = new Client({ name: 'test-agent', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL('http://loveseat.test/mcp'), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
    fetch: async (url, init) => app.request(String(url), init),
  })
  await client.connect(transport)
  return client
}

export const textOf = (result: Awaited<ReturnType<Client['callTool']>>) =>
  (result.content as { type: string; text: string }[]).map((part) => part.text).join('\n')

export const sign = (body: string, secret = webhookSecret) =>
  `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`

export function deliver(app: App, event: string, payload: unknown, secret = webhookSecret) {
  const body = JSON.stringify(payload)
  return app.request('/webhooks/github', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-github-event': event,
      'x-github-delivery': crypto.randomUUID(),
      'x-hub-signature-256': sign(body, secret),
    },
    body,
  })
}

export const repo = 'octo-org/web'
const repository = { id: 1, name: 'web', full_name: repo, owner: { login: 'octo-org' } }
const installation = { id: 42, account: { login: 'octo-org' } }

export const installed = () => ({
  action: 'created',
  installation,
  repositories: [{ id: 1, name: 'web', full_name: repo, private: false }],
  sender: { login: 'octo', type: 'User' },
})

export const installationRepositories = (added: string[], removed: string[]) => {
  const repositories = (names: string[]) =>
    names.map((name, index) => ({ id: index + 10, name: name.split('/')[1], full_name: name, private: false }))
  return {
    action: 'added',
    installation,
    repository_selection: 'selected',
    repositories_added: repositories(added),
    repositories_removed: repositories(removed),
    sender: { login: 'octo', type: 'User' },
  }
}

export const issue = { number: 7, title: 'Add a dark mode', body: 'The site needs a dark mode.', labels: [] }

const labelEvent = (action: 'labeled' | 'unlabeled', label: string, all: string[], login: string) => ({
  action,
  issue: { ...issue, labels: all.map((name) => ({ name })) },
  label: { name: label },
  repository,
  installation,
  sender: { login, type: 'User' },
})

/** `all` is every label the issue has after the event. */
export const labeled = (label = 'loveseat', all = [label], login = 'octo') => labelEvent('labeled', label, all, login)

export const unlabeled = (label: string, all: string[] = [], login = 'octo') =>
  labelEvent('unlabeled', label, all, login)

const writer = { login: 'octo', type: 'User' }

export const issueEvent = (
  action: 'closed' | 'reopened' | 'edited',
  labels: string[] = ['loveseat'],
  sender = writer,
) => ({
  action,
  issue: { ...issue, labels: labels.map((name) => ({ name })) },
  repository,
  installation,
  sender,
})

/** An edit of the issue that changes the fields in `changes`, on top of `issueText`. */
export const edited = (
  changes: { title?: string; body?: string },
  login = 'octo',
  issueText: { title?: string; body?: string } = {},
) => {
  const event = issueEvent('edited', ['loveseat'], { login, type: 'User' })
  const before = { ...event.issue, ...issueText }
  return {
    ...event,
    issue: { ...before, ...changes },
    changes: Object.fromEntries(Object.keys(changes).map((key) => [key, { from: before[key as 'title' | 'body'] }])),
  }
}

const issueLink = (number: number) => ({
  number,
  repository_url: `https://api.github.com/repos/${repo}`,
  state: 'open',
})

/** A "blocked by" link between two issues of `repo`, as GitHub sends it for the blocked one. */
export const dependencyEvent = (
  action: 'blocked_by_added' | 'blocked_by_removed',
  blocked: number,
  blocking: number,
) => ({
  action,
  blocked_issue: issueLink(blocked),
  blocking_issue: issueLink(blocking),
  repository,
  installation,
  sender: writer,
})

export const deployed = (ref: string, state = 'success') => ({
  action: 'created',
  deployment_status: { state, environment_url: 'https://4f1c2b9a.sofa-trial-web.pages.dev' },
  deployment: { ref, sha: 'a93a91ae711100b236680433c900db6eb128a0f8', environment: 'preview' },
  repository,
  installation,
  sender: { login: 'github-actions[bot]', type: 'Bot' },
})

export const commented = (body: string, login = 'octo', association = 'OWNER', type = 'User') => ({
  action: 'created',
  issue,
  comment: { id: 99, body, user: { login, type }, author_association: association, performed_via_github_app: null },
  repository,
  installation,
  sender: { login, type },
})

/** Installs the App, adds a Runner and a Project WEB on `repo`, as a User would. */
export async function setUpProject(
  app: App,
  send: (method: string, path: string, body?: unknown) => Promise<Response>,
) {
  await deliver(app, 'installation', installed())
  const runner = await send('POST', '/api/runners', {
    name: 'Claude',
    authKind: 'api_key',
    apiKey: 'sk-ant-test',
    concurrency: 1,
  })
  const { runner: created } = (await runner.json()) as { runner: { id: number } }
  const project = await send('POST', '/api/projects', {
    key: 'WEB',
    name: 'Website',
    repo,
    label: 'loveseat',
    defaultRunnerId: created.id,
    privateAttachments: false,
  })
  if (project.status !== 201) throw new Error(`Project not created: ${await project.text()}`)
  return { runnerId: created.id }
}
