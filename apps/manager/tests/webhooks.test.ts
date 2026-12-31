import type { QuestionsResponse, WorkItemResponse, WorkItemsResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { latestPhaseRun, updatePhaseRun } from '../src/flow/phaseRuns.ts'
import { runsOfPhaseRun } from '../src/runs/store.ts'
import { createQuestion } from '../src/workItems/questions.ts'
import { findWorkItemByKey, setFlow } from '../src/workItems/store.ts'
import { listInstallations, saveInstallation } from '../src/github/installations.ts'
import {
  commented,
  deliver,
  dependencyEvent,
  deployed,
  edited,
  installationRepositories,
  installed,
  issueEvent,
  labeled,
  repo,
  setUpProject,
} from './agent.ts'
import { fakeDocker } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

/** Leaves WEB-1's Triage waiting on a Question its first Run asked. */
function askInTriage(db: ReturnType<typeof testApp>['db']) {
  const { item } = findWorkItemByKey(db, 'WEB-1')!
  const phaseRun = latestPhaseRun(db, item.id, 'triage')!
  const [asking] = runsOfPhaseRun(db, phaseRun.id)
  createQuestion(db, item.id, asking.id, 'Which colours?')
  updatePhaseRun(db, phaseRun.id, { status: 'waiting_question' })
  setFlow(db, item.id, 'waiting_question')
  return asking
}

it('creates one Work Item for a labelled issue, however often the label comes', async () => {
  const { app } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)

  expect((await deliver(app, 'issues', labeled('bug'))).status).toBe(200)
  expect((await deliver(app, 'issues', labeled())).status).toBe(200)
  expect((await deliver(app, 'issues', labeled())).status).toBe(200)

  const { workItems } = (await (await send('GET', '/api/work-items')).json()) as WorkItemsResponse
  expect(workItems).toMatchObject([{ key: 'WEB-1', title: 'Add a dark mode', phase: 'triage', issueNumber: 7 }])
})

it('rejects a delivery with a bad signature', async () => {
  const { app } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)

  const response = await deliver(app, 'issues', labeled(), 'not-the-secret')

  expect(response.status).toBe(401)
  expect(((await (await send('GET', '/api/work-items')).json()) as WorkItemsResponse).workItems).toEqual([])
})

it('answers the open Question with a reply on the issue and resumes its Phase', async () => {
  const github = fakeGitHub()
  github.readers.add('reader').add('drive-by')
  const { app, db, services } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  await services.idle()
  const asking = askInTriage(db)

  await deliver(app, 'issue_comment', commented('Use the brand colours.', 'drive-by', 'NONE'))
  expect((await deliver(app, 'issue_comment', commented('Use red.', 'reader', 'MEMBER'))).status).toBe(200)
  // GitHub can report a writer whose org membership is private as a CONTRIBUTOR.
  await deliver(app, 'issue_comment', commented('Use the grey palette.', 'octo', 'CONTRIBUTOR'))
  await services.idle()

  const read = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(read.questions).toMatchObject([
    { text: 'Which colours?', answer: 'Use the grey palette.', answeredBy: 'octo' },
  ])
  expect(read.runs[0]).toMatchObject({ role: 'Triager', phaseRunId: asking.phaseRunId, branch: 'loveseat/WEB-1' })
  expect(read.runs[0].id).not.toBe(asking.id)
})

it('stops the Work Item when its issue closes: Runs cancelled, Questions closed, replies ignored', async () => {
  const docker = fakeDocker(() => ({ lines: [], hold: new Promise<void>(() => {}) }))
  const { app, db, services } = testApp({}, docker.client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  while (docker.started.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
  askInTriage(db)

  await deliver(app, 'issues', issueEvent('closed'))
  await deliver(app, 'issue_comment', commented('Use the grey palette.'))
  await services.idle()

  const read = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(read.workItem.status).toBe('closed')
  expect(read.runs.map((run) => run.status)).toEqual(['cancelled'])
  expect(read.questions).toMatchObject([{ answer: null, closedAt: expect.any(String) }])
  expect(((await (await send('GET', '/api/questions')).json()) as QuestionsResponse).questions).toEqual([])
})

it('ignores a close from someone without write access, but not from a Bot', async () => {
  const docker = fakeDocker(() => ({ lines: [], hold: new Promise<void>(() => {}) }))
  const github = fakeGitHub()
  github.readers.add('reader')
  const { app, db, services } = testApp({}, docker.client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  while (docker.started.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
  askInTriage(db)
  const read = async () => (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse

  await deliver(app, 'issues', issueEvent('closed', ['loveseat'], { login: 'reader', type: 'User' }))
  const afterReader = await read()
  expect(afterReader.workItem.status).not.toBe('closed')
  expect(afterReader.runs.map((run) => run.status)).not.toContain('cancelled')
  expect(afterReader.questions).toMatchObject([{ answer: null, closedAt: null }])

  await deliver(app, 'issues', issueEvent('closed', ['loveseat'], { login: 'loveseat[bot]', type: 'Bot' }))
  await services.idle()
  expect((await read()).workItem.status).toBe('closed')
})

it('ignores an edit of the issue from someone without write access', async () => {
  const github = fakeGitHub()
  github.readers.add('reader')
  const { app, services } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  await services.idle()
  const workItem = async () =>
    ((await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse).workItem
  const lightMode = { title: 'Add a light mode', body: 'The site needs a light mode.' }

  await deliver(app, 'issues', edited(lightMode, 'reader'))
  await services.idle()
  expect(await workItem()).toMatchObject({ title: 'Add a dark mode', body: 'The site needs a dark mode.' })

  await deliver(app, 'issues', edited({ title: 'Add a light mode' }, 'octo', { body: lightMode.body }))
  await services.idle()
  expect(await workItem()).toMatchObject({ title: 'Add a light mode', body: 'The site needs a dark mode.' })
})

it('resumes a closed Work Item at its Phase, waiting at the Gate, on reopen unless the label is gone', async () => {
  const github = fakeGitHub()
  const { app, services } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  await services.idle()
  const workItem = async () =>
    ((await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse).workItem

  await deliver(app, 'issues', issueEvent('closed'))
  await deliver(app, 'issues', issueEvent('reopened', ['bug']))
  await services.idle()
  expect((await workItem()).status).toBe('closed')

  await deliver(app, 'issues', issueEvent('reopened'))
  await services.idle()
  expect(await workItem()).toMatchObject({ phase: 'triage', status: 'waiting_gate' })
  expect(github.comments[0].body).toContain('Its issue was reopened: approve to go on with the Triage.')

  await send('POST', '/api/work-items/WEB-1/approve')
  await services.idle()
  expect((await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse).toMatchObject({
    runs: [{ role: 'Triager' }, { role: 'Triager' }],
  })
})

it("records a successful deployment of a Work Item's branch by the Project's CI as its Preview", async () => {
  const { app, services } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  await services.idle()

  await deliver(app, 'deployment_status', deployed('loveseat/WEB-1', 'failure'))
  await deliver(app, 'deployment_status', deployed('loveseat/WEB-2'))
  await deliver(app, 'deployment_status', deployed('main'))
  const before = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(before.workItem.preview).toBeNull()

  expect((await deliver(app, 'deployment_status', deployed('loveseat/WEB-1'))).status).toBe(200)
  await services.idle()
  const read = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(read.workItem.preview).toMatchObject({
    url: 'https://4f1c2b9a.sofa-trial-web.pages.dev',
    source: 'ci',
    sha: 'a93a91ae711100b236680433c900db6eb128a0f8',
  })
})

it('keeps the archived and public flags of repos that stay installed, as webhooks never say', async () => {
  const { app, db } = testApp()
  saveInstallation(db, {
    id: 42,
    account: 'octo-org',
    repos: ['octo-org/a', 'octo-org/b', 'octo-org/web'],
    archived: ['octo-org/a', 'octo-org/b'],
    public: ['octo-org/b', 'octo-org/web'],
  })

  await deliver(app, 'installation_repositories', installationRepositories(['octo-org/new'], ['octo-org/b']))
  expect(listInstallations(db)).toMatchObject([
    { repos: ['octo-org/a', 'octo-org/new', 'octo-org/web'], archived: ['octo-org/a'], public: ['octo-org/web'] },
  ])

  const accepted = { ...installed(), action: 'new_permissions_accepted' }
  accepted.repositories = [{ id: 2, name: 'a', full_name: 'octo-org/a', private: false }, ...accepted.repositories]
  await deliver(app, 'installation', accepted)
  expect(listInstallations(db)).toMatchObject([
    { repos: ['octo-org/a', 'octo-org/web'], archived: ['octo-org/a'], public: ['octo-org/web'] },
  ])
})

it('starts a held Work Item once its blockers close, whoever closes them, or are unlinked', async () => {
  const github = fakeGitHub()
  github.readers.add('reader')
  github.blockers.set(`${repo}#7`, [
    { repo, number: 3 },
    { repo, number: 4 },
  ])
  const { app, services } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  const workItem = async () =>
    ((await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse).workItem

  github.closedIssues.add(`${repo}#4`)
  const closedByReader = issueEvent('closed', [], { login: 'reader', type: 'User' })
  await deliver(app, 'issues', { ...closedByReader, issue: { ...closedByReader.issue, number: 4 } })
  expect(await workItem()).toMatchObject({
    status: 'waiting_blocker',
    waitReason: expect.stringMatching(/^Blocked by #3,/),
  })

  github.blockers.set(`${repo}#7`, [{ repo, number: 4 }])
  expect((await deliver(app, 'issue_dependencies', dependencyEvent('blocked_by_removed', 7, 3))).status).toBe(200)
  await services.idle()
  const read = (await (await send('GET', '/api/work-items/WEB-1')).json()) as WorkItemResponse
  expect(read.workItem.phase).toBe('triage')
  expect(read.runs.map((run) => run.role)).toEqual(['Triager'])
})
