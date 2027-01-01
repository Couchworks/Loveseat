import { readFileSync } from 'node:fs'
import { repositoryGuidePath, type WorkItemResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { repositoryGuideText } from '../src/intake/brief.ts'
import { connectAgent, deliver, labeled, setUpProject, textOf } from './agent.ts'
import { artifactsEnv } from './fakeArtifacts.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

// The Triage Run's container stays running until `release`, so the test can play the agent against /mcp.
async function runningTriage(env: NodeJS.ProcessEnv = {}) {
  let release = () => {}
  const hold = new Promise<void>((resolve) => (release = resolve))
  const docker = fakeDocker(() => ({ lines: fixtureLines, hold }))
  const github = fakeGitHub()
  const { app, services } = testApp(env, docker.client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  while (docker.started.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
  const token = docker.started[0].env.LOVESEAT_RUN_TOKEN
  const read = async () => (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  return { app, services, docker, github, token, release, read }
}

it('tells the agent its Phase and role, and stores its Contribution on finish', async () => {
  const { app, services, github, token, release, read } = await runningTriage()
  const agent = await connectAgent(app, token)

  const workItem = textOf(await agent.callTool({ name: 'read_work_item' }))
  expect(workItem).toContain('**Phase:** triage · **Step:** lead · **Role:** Triager')
  expect(workItem).toContain('`fields`: an object like `{"track":"small"}`')
  await agent.callTool({
    name: 'finish',
    arguments: { summary: 'A **small** change.', outcome: 'triaged', fields: { track: 'small' } },
  })
  release()
  await services.idle()

  const item = await read()
  expect(item.contributions[0]).toMatchObject({
    markdown: 'A **small** change.',
    role: 'Triager',
    fields: { track: 'small' },
  })
  expect(item.workItem.track).toBe('small')
  expect(github.comments[0].body).toContain('| Triage | ✅ done |')
})

it('gives the agent the Repository guide as this Loveseat ships it', async () => {
  const { app, token } = await runningTriage()
  const agent = await connectAgent(app, token)

  const guide = textOf(await agent.callTool({ name: 'read_repository_guide' }))

  expect(guide).toBe(readFileSync(new URL(`../../../${repositoryGuidePath}`, import.meta.url), 'utf8'))
  // One call should return it whole: agents warn on tool results past about 10k tokens.
  expect(Buffer.byteLength(guide)).toBeLessThan(40 * 1024)
})

it.each([
  ['without', {}],
  ['with', artifactsEnv],
])('lists the Repository guide in every brief, %s the artifacts Worker, and says when to read it', async (_, env) => {
  const { docker } = await runningTriage(env)

  const brief = docker.started[0].env.LOVESEAT_PROMPT

  expect(brief).toMatch(/## Loveseat's tools\n[\s\S]*\n- read_repository_guide: [\s\S]*## The repository\n/)
  expect(brief.slice(brief.indexOf('## The repository'))).toContain(repositoryGuideText)
})

it('refuses a finish whose outcome or fields do not fit the Phase, saying why', async () => {
  const { app, token } = await runningTriage()
  const agent = await connectAgent(app, token)

  const wrongOutcome = await agent.callTool({ name: 'finish', arguments: { summary: 'x', outcome: 'done' } })
  const wrongFields = await agent.callTool({
    name: 'finish',
    arguments: { summary: 'x', outcome: 'triaged', fields: { track: 'medium' } },
  })

  expect(wrongOutcome.isError).toBe(true)
  expect(textOf(wrongOutcome)).toBe('The outcome must be one of `triaged`, `blocked`.')
  expect(wrongFields.isError).toBe(true)
  expect(textOf(wrongFields)).toMatch(/track[\s\S]*They should look like {"track":"small"}/)
  const right = await agent.callTool({
    name: 'finish',
    arguments: { summary: 'x', outcome: 'triaged', fields: { track: 'full' } },
  })
  expect(right.isError).toBeFalsy()
})

it('refuses a Question in a Phase that takes none', async () => {
  const { app, token } = await runningTriage()
  const agent = await connectAgent(app, token)

  const answer = await agent.callTool({ name: 'ask', arguments: { question: 'Small or full?' } })

  expect(answer.isError).toBe(true)
  expect(textOf(answer)).toMatch(/can't ask a Question/)
})

it('refuses a wrong token, and the Run token once the Run has ended', async () => {
  const { app, services, token, release } = await runningTriage()
  await expect(connectAgent(app, 'not-a-token')).rejects.toThrow()

  release()
  await services.idle()

  await expect(connectAgent(app, token)).rejects.toThrow()
})
