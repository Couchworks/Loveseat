import { expect, it } from 'vitest'
import { findWorkItemByKey } from '../src/workItems/store.ts'
import { deliver, labeled, repo, setUpProject, unlabeled } from './agent.ts'
import { fakeDocker } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

async function labelledIssue(labels: string[]) {
  const github = fakeGitHub()
  github.readers.add('reader')
  const { app, db, services } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  const { runnerId } = await setUpProject(app, send)
  await send('POST', '/api/projects', {
    key: 'APP',
    name: 'The app of the same repo',
    repo,
    label: 'app',
    defaultRunnerId: runnerId,
  })
  await deliver(app, 'issues', labeled('loveseat', labels))
  await services.idle()
  return {
    app,
    github,
    labelsOf: (key: string) => findWorkItemByKey(db, key)?.item.labels,
    kindOf: (key: string) => findWorkItemByKey(db, key)?.item.kind,
  }
}

it('keeps every label the issue has when its Work Item is created', async () => {
  const { labelsOf } = await labelledIssue(['bug', 'persona:ui-designer', 'loveseat'])

  expect(labelsOf('WEB-1')).toEqual(['bug', 'persona:ui-designer', 'loveseat'])
})

it('then adds and removes only the label an event names, on every Work Item of the issue', async () => {
  const { app, labelsOf } = await labelledIssue(['loveseat', 'bug'])
  await deliver(app, 'issues', labeled('app', ['loveseat', 'bug', 'app']))

  await deliver(
    app,
    'issues',
    labeled('persona:qa-tester', ['loveseat', 'persona:not-by-a-writer', 'persona:qa-tester']),
  )
  expect(labelsOf('WEB-1')).toEqual(['loveseat', 'bug', 'app', 'persona:qa-tester'])
  expect(labelsOf('APP-1')).toEqual(['loveseat', 'bug', 'app', 'persona:qa-tester'])

  await deliver(app, 'issues', unlabeled('Persona:QA-tester', []))
  expect(labelsOf('WEB-1')).toEqual(['loveseat', 'bug', 'app'])
  expect(labelsOf('APP-1')).toEqual(['loveseat', 'bug', 'app'])
})

it('ignores a label change from someone without write access', async () => {
  const { app, labelsOf } = await labelledIssue(['loveseat', 'persona:ui-designer'])

  await deliver(app, 'issues', labeled('persona:qa-tester', ['persona:qa-tester'], 'reader'))
  await deliver(app, 'issues', unlabeled('persona:ui-designer', [], 'reader'))

  expect(labelsOf('WEB-1')).toEqual(['loveseat', 'persona:ui-designer'])
})

it('applies the label events of an issue in the order they arrive, however slow each access check is', async () => {
  const { app, github, labelsOf } = await labelledIssue(['loveseat'])
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  let checks = 0
  github.client.canWrite = async () => {
    if (++checks === 1) await held
    return true
  }

  const added = deliver(app, 'issues', labeled('persona:qa-tester', ['loveseat', 'persona:qa-tester']))
  while (checks === 0) await new Promise((resolve) => setTimeout(resolve, 1))
  const removed = deliver(app, 'issues', unlabeled('persona:qa-tester', ['loveseat']))
  await new Promise((resolve) => setTimeout(resolve, 20))
  release()
  await Promise.all([added, removed])

  expect(labelsOf('WEB-1')).toEqual(['loveseat'])
})

it('makes a skill Work Item only of an issue that has a skill: label when its Work Item is created', async () => {
  const { app, kindOf } = await labelledIssue(['loveseat'])
  await deliver(app, 'issues', labeled('Skill:Release-Notes', ['loveseat', 'Skill:Release-Notes']))
  await deliver(app, 'issues', labeled('app', ['loveseat', 'Skill:Release-Notes', 'app']))

  expect(kindOf('WEB-1')).toBe('change')
  expect(kindOf('APP-1')).toBe('skill')
})
