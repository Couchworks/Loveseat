import type { RunStatus, Vendor } from '@sofa-lite/shared'
import { expect, it } from 'vitest'
import { codexFixtureLines, fakeDocker, fixtureLines } from '../../tests/fakeDocker.ts'
import { loadConfig } from '../config.ts'
import { openDb } from '../db/index.ts'
import { createRunner } from '../runners/store.ts'
import { createLive } from '../runs/live.ts'
import { createRun, findRun, listEvents } from '../runs/store.ts'
import { createExecutor } from './executor.ts'

const apiKey = 'sk-ant-api03-planted'
const githubToken = 'ghp_planted_token'

function setUp(docker: ReturnType<typeof fakeDocker>, concurrency = 1, vendor: Vendor = 'claude', key = apiKey) {
  const config = loadConfig({ NODE_ENV: 'test', GITHUB_TOKEN: githubToken, WORKER_IMAGE_CODEX: 'codex-image' })
  const db = openDb(':memory:')
  const live = createLive()
  const runner = createRunner(
    db,
    { name: vendor, vendor, authKind: 'api_key', apiKey: key, concurrency },
    config.secretKey,
  )
  const model = vendor === 'codex' ? 'gpt-6.2-sol' : 'sonnet'
  const queue = (prompt = 'Summarise the repo') =>
    createRun(db, { runnerId: runner.id, vendor, repo: 'octocat/Hello-World', branch: '', prompt, model }).id
  return { db, live, queue, executor: createExecutor({ db, docker: docker.client, live, config }) }
}

it('runs a queued Run to success and stores its transcript without secrets', async () => {
  const leak = JSON.stringify({
    type: 'assistant',
    message: { content: [{ type: 'text', text: `key ${apiKey} token ${githubToken}` }] },
  })
  const docker = fakeDocker(() => ({ lines: [...fixtureLines.slice(0, -1), leak, fixtureLines.at(-1)!] }))
  const { db, live, queue, executor } = setUp(docker)
  const runId = queue()
  const statuses: RunStatus[] = []
  live.subscribe(runId, (message) => message.type === 'status' && statuses.push(message.run.status))

  executor.kick()
  await executor.idle()

  expect(statuses).toEqual(['running', 'succeeded'])
  expect(docker.started[0].env).toMatchObject({ ANTHROPIC_API_KEY: apiKey, GH_TOKEN: githubToken })
  expect(findRun(db, runId)).toMatchObject({ status: 'succeeded', exitCode: 0, costUsd: 0.0412, durationMs: 18342 })
  const stored = JSON.stringify(listEvents(db, runId))
  expect(listEvents(db, runId)).toHaveLength(12)
  expect(stored).not.toContain(apiKey)
  expect(stored).not.toContain(githubToken)
  expect(stored).toContain('key [secret] token [secret]')
})

it('starts no more Runs on a Runner than its concurrency allows', async () => {
  let release = () => {}
  const hold = new Promise<void>((resolve) => (release = resolve))
  const docker = fakeDocker(() => ({ lines: fixtureLines, hold }))
  const { db, queue, executor } = setUp(docker, 1)
  const first = queue('first')
  const second = queue('second')

  executor.kick()
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(findRun(db, first)?.status).toBe('running')
  expect(findRun(db, second)?.status).toBe('queued')
  expect(docker.started).toHaveLength(1)

  release()
  await executor.idle()
  expect(docker.started.map((spec) => spec.env.SOFA_PROMPT)).toEqual(['first', 'second'])
  expect(findRun(db, second)?.status).toBe('succeeded')
})

it('starts a Codex Runner on the Codex image with its OpenAI key, reads its JSONL and scrubs the key', async () => {
  const openAiKey = 'sk-proj-planted-openai-key'
  const leak = JSON.stringify({ type: 'item.completed', item: { id: 'x', type: 'agent_message', text: openAiKey } })
  const docker = fakeDocker(() => ({ lines: [...codexFixtureLines.slice(0, -1), leak, codexFixtureLines.at(-1)!] }))
  const { db, queue, executor } = setUp(docker, 1, 'codex', openAiKey)
  const runId = queue()

  executor.kick()
  await executor.idle()

  expect(docker.started[0]).toMatchObject({
    image: 'codex-image',
    env: { SOFA_VENDOR: 'codex', SOFA_MODEL: 'gpt-6.2-sol', OPENAI_API_KEY: openAiKey },
  })
  expect(docker.started[0].env.ANTHROPIC_API_KEY).toBeUndefined()
  expect(findRun(db, runId)).toMatchObject({ status: 'succeeded', vendor: 'codex', costUsd: null, inputTokens: 24500 })
  const stored = JSON.stringify(listEvents(db, runId))
  expect(stored).not.toContain(openAiKey)
  expect(listEvents(db, runId)[0].entry).toMatchObject({ kind: 'init', vendor: 'codex', model: 'gpt-6.2-sol' })
})
