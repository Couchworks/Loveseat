import type { InboxResponse, RunnerResponse, RunnersResponse, WorkItemResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { deliver, labeled, setUpProject } from './agent.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

it('fails a Run on a signed-out subscription Runner before it starts, says how to sign in, and lists the Runner', async () => {
  let loggedIn = false
  const docker = fakeDocker((spec) =>
    spec.command
      ? { lines: [JSON.stringify({ loggedIn, loginExpiresAt: loggedIn ? '2027-01-02T00:00:00.000Z' : null })] }
      : { lines: fixtureLines },
  )
  const { app, services } = testApp({}, docker.client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  const added = await send('POST', '/api/runners', { name: 'Max plan', authKind: 'subscription', concurrency: 1 })
  const { runner } = (await added.json()) as RunnerResponse
  await send('PATCH', '/api/projects/WEB', { defaultRunnerId: runner.id })

  await deliver(app, 'issues', labeled())
  await services.idle()

  const { workItem } = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(workItem.status).toBe('failed')
  expect(workItem.waitReason).toContain(`Runner Max plan is signed out; sign it in with \`${runner.signInCommand}\``)
  expect(docker.started.map((spec) => spec.command ?? 'a Run')).toEqual([['claude', 'auth', 'status', '--json']])
  const inbox = (await (await send('GET', '/api/inbox')).json()) as InboxResponse
  expect(inbox.runnersToSignIn.map(({ name, signIn }) => [name, signIn?.state])).toEqual([['Max plan', 'signed_out']])

  loggedIn = true
  expect((await send('POST', `/api/work-items/WEB-1/retry`)).status).toBe(200)
  await services.idle()

  const { runners } = (await (await send('GET', '/api/runners')).json()) as RunnersResponse
  expect(runners.find(({ id }) => id === runner.id)?.signIn).toMatchObject({
    state: 'signed_in',
    expiresAt: '2027-01-02T00:00:00.000Z',
  })
  expect(docker.started.at(-1)?.volumes).toEqual([
    { name: runner.signInCommand!.split(' ')[5].split(':')[0], target: '/claude', readOnly: false },
  ])
  expect(((await (await send('GET', '/api/inbox')).json()) as InboxResponse).runnersToSignIn).toEqual([])
})
