import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { RunnerResponse } from '@loveseat/shared'
import { afterAll, expect, it } from 'vitest'
import type { ContainerSpec } from '../src/executor/docker.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { signIn, testApp } from './testApp.ts'

type Seen = { url: string; headers: IncomingHttpHeaders; body: string }
const seen: Seen[] = []
const vendorApi = createServer((request, response) => {
  let body = ''
  request.on('data', (chunk) => (body += chunk))
  request.on('end', () => {
    seen.push({ url: request.url!, headers: request.headers, body })
    response.writeHead(200, { 'content-type': 'application/json' }).end('{"id":"resp_1"}')
  })
})
await new Promise<void>((resolve) => vendorApi.listen(0, '127.0.0.1', resolve))
const vendorUrl = `http://127.0.0.1:${(vendorApi.address() as AddressInfo).port}`
afterAll(() => vendorApi.close())

it("passes a Run's model requests to its vendor with the Runner's key, which never enters the container", async () => {
  const openAiKey = 'sk-proj-real-openai-key'
  const anthropicKey = 'sk-ant-real-anthropic-key'
  let agentWork = async (_spec: ContainerSpec) => {}
  const docker = fakeDocker((spec) => ({ lines: fixtureLines, hold: agentWork(spec) }))
  const { app, services } = testApp({ FORWARD_OPENAI_URL: vendorUrl, FORWARD_ANTHROPIC_URL: vendorUrl }, docker.client)
  const { send } = await signIn(app)
  const addRunner = async (vendor: string, apiKey: string) =>
    (
      (await (
        await send('POST', '/api/runners', { name: vendor, vendor, authKind: 'api_key', apiKey, concurrency: 1 })
      ).json()) as RunnerResponse
    ).runner
  const forward = (path: string, headers: Record<string, string>) =>
    app.request(`/forward${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: '{"input":"hi"}',
    })

  const answers: Record<string, number> = {}
  let codexToken = ''
  agentWork = async (spec) => {
    if (spec.env.LOVESEAT_VENDOR === 'codex') {
      codexToken = spec.env.LOVESEAT_FORWARD_TOKEN
      const bearer = { authorization: `Bearer ${codexToken}` }
      answers.responses = (await forward('/openai/v1/responses', bearer)).status
      answers.otherToken = (
        await forward('/openai/v1/responses', { authorization: 'Bearer loveseat_fwd_guess' })
      ).status
      answers.files = (await forward('/openai/v1/files', bearer)).status
      answers.otherVendor = (await forward('/anthropic/v1/messages', { 'x-api-key': codexToken })).status
    } else {
      answers.messages = (await forward('/anthropic/v1/messages', { 'x-api-key': spec.env.ANTHROPIC_API_KEY })).status
    }
  }

  for (const [vendor, apiKey] of [
    ['codex', openAiKey],
    ['claude', anthropicKey],
  ]) {
    const runner = await addRunner(vendor, apiKey)
    await send('POST', '/api/runs', { runnerId: runner.id, repo: 'octo-org/web', branch: '', prompt: 'Hi', model: 'm' })
    await services.idle()
  }

  expect(answers).toEqual({ responses: 200, otherToken: 401, files: 404, otherVendor: 401, messages: 200 })
  expect(seen.map(({ url, headers, body }) => [url, headers.authorization ?? headers['x-api-key'], body])).toEqual([
    ['/v1/responses', `Bearer ${openAiKey}`, '{"input":"hi"}'],
    ['/v1/messages', anthropicKey, '{"input":"hi"}'],
  ])
  const env = JSON.stringify(docker.started.map((spec) => spec.env))
  expect(env).not.toContain(openAiKey)
  expect(env).not.toContain(anthropicKey)
  expect(docker.started[0].env).toMatchObject({
    LOVESEAT_OPENAI_BASE_URL: 'http://host.docker.internal:3000/forward/openai/v1',
  })
  expect((await forward('/openai/v1/responses', { authorization: `Bearer ${codexToken}` })).status).toBe(401)
})
