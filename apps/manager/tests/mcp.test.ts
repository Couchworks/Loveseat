import type { WorkItemResponse } from '@sofa-lite/shared'
import { expect, it } from 'vitest'
import { connectAgent, deliver, labeled, setUpProject, textOf } from './agent.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

// The container stays running until `release`, so the test can play the agent against /mcp.
async function runningRun() {
  let release = () => {}
  const hold = new Promise<void>((resolve) => (release = resolve))
  const docker = fakeDocker(() => ({ lines: fixtureLines, hold }))
  const github = fakeGitHub()
  const { app, services } = testApp({}, docker.client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  await send('POST', '/api/work-items/WEB-1/runs', {})
  while (docker.started.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
  const token = docker.started[0].env.SOFA_RUN_TOKEN
  const read = async () => (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  return { app, services, github, token, release, read }
}

it('stores the Contribution on finish and shows it in the Report', async () => {
  const { app, services, github, token, release, read } = await runningRun()
  const agent = await connectAgent(app, token)

  expect(textOf(await agent.callTool({ name: 'read_work_item' }))).toContain('The site needs a dark mode.')
  await agent.callTool({ name: 'finish', arguments: { summary: 'Added a **dark mode** toggle.', outcome: 'done' } })
  release()
  await services.idle()

  const item = await read()
  expect(item.workItem.state).toBe('done')
  expect(item.contributions).toMatchObject([{ markdown: 'Added a **dark mode** toggle.', outcome: 'done' }])
  expect(item.runs[0].status).toBe('succeeded')
  expect(github.comments).toHaveLength(1)
  expect(github.comments[0].body).toContain('Added a **dark mode** toggle.')
  expect(github.comments[0].body).toContain('https://sofa.test/runs/')
})

it('creates a Question on ask and leaves the Work Item waiting', async () => {
  const { app, services, github, token, release, read } = await runningRun()
  const agent = await connectAgent(app, token)

  const answer = await agent.callTool({ name: 'ask', arguments: { question: 'Should it follow the OS setting?' } })
  release()
  await services.idle()

  expect(textOf(answer)).toMatch(/Stop now/)
  const item = await read()
  expect(item.workItem.state).toBe('waiting')
  expect(item.questions).toMatchObject([{ text: 'Should it follow the OS setting?', answer: null }])
  const asked = github.comments.find((comment) => comment.body.includes('### Question'))!
  expect(asked.body).toContain('Should it follow the OS setting?')
  expect(asked.body).not.toMatch(/@\w/)
})

it('refuses a wrong token, and the Run token once the Run has ended', async () => {
  const { app, services, token, release } = await runningRun()
  await expect(connectAgent(app, 'not-a-token')).rejects.toThrow()

  release()
  await services.idle()

  await expect(connectAgent(app, token)).rejects.toThrow()
})
