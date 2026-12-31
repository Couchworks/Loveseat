import {
  personasResponseSchema,
  type ProjectResponse,
  type ProjectsResponse,
  type RunsResponse,
  skillsResponseSchema,
  type WorkItemsResponse,
} from '@loveseat/shared'
import { expect, it } from 'vitest'
import { contributions, questions } from '../src/db/schema.ts'
import { connectAgent, deliver, labeled, setUpProject } from './agent.ts'
import { fakeDocker, fixtureLines } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

it('edits a Project, but never its key or repo', async () => {
  const { app } = testApp({}, fakeDocker().client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)

  const edited = await send('PATCH', '/api/projects/WEB', { name: 'Site', label: 'agent', key: 'X', repo: 'a/b' })

  expect(((await edited.json()) as ProjectResponse).project).toMatchObject({
    key: 'WEB',
    repo: 'octo-org/web',
    name: 'Site',
    label: 'agent',
  })
})

it('deletes a Project with its Work Items once no Run is active, and keeps the Runs', async () => {
  let release = () => {}
  const hold = new Promise<void>((resolve) => (release = resolve))
  const docker = fakeDocker(() => ({ lines: fixtureLines, hold }))
  const { app, db, services } = testApp({}, docker.client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await deliver(app, 'issues', labeled())
  while (docker.started.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
  const agent = await connectAgent(app, docker.started[0].env.LOVESEAT_RUN_TOKEN)
  await agent.callTool({
    name: 'finish',
    arguments: { summary: 'Small.', outcome: 'triaged', fields: { track: 'small' } },
  })

  expect((await send('DELETE', '/api/projects/WEB')).status).toBe(409)
  release()
  await services.idle()
  expect(db.select().from(contributions).all()).toHaveLength(1)
  expect((await send('DELETE', '/api/projects/WEB')).status).toBe(200)

  expect((await send('GET', '/api/projects/WEB')).status).toBe(404)
  expect(((await (await send('GET', '/api/work-items')).json()) as WorkItemsResponse).workItems).toEqual([])
  expect(db.select().from(questions).all()).toEqual([])
  expect(db.select().from(contributions).all()).toEqual([])
  const { runs } = (await (await send('GET', '/api/runs')).json()) as RunsResponse
  expect(runs).toMatchObject([
    { workItemKey: null, role: 'Builder', status: 'failed' },
    { workItemKey: null, role: 'Triager', status: 'succeeded' },
  ])
})

it('refuses a Project on a repo GitHub reports archived, until it is unarchived', async () => {
  const installations = [
    { id: 42, account: 'octo-org', repos: ['octo-org/old', 'octo-org/web'], archived: ['octo-org/old'], public: [] },
  ]
  const { app } = testApp({}, fakeDocker().client, fakeGitHub(installations).client)
  const { send } = await signIn(app)
  const create = () =>
    send('POST', '/api/projects', { key: 'OLD', name: 'Old', repo: 'Octo-Org/Old', defaultRunnerId: null })
  await send('POST', '/api/github/refresh')

  const refused = await create()
  expect(refused.status).toBe(400)
  expect(await refused.json()).toEqual({ error: 'Octo-Org/Old is archived on GitHub.' })
  expect(((await (await send('GET', '/api/projects')).json()) as ProjectsResponse).projects).toEqual([])

  installations[0].archived = []
  await send('POST', '/api/github/refresh')
  expect((await create()).status).toBe(201)
})

it('makes attachments private unless GitHub reports the repo public, and lets the User choose', async () => {
  const installations = [
    {
      id: 42,
      account: 'octo-org',
      repos: ['octo-org/open', 'octo-org/secret'],
      archived: [],
      public: ['octo-org/open'],
    },
  ]
  const { app } = testApp({}, fakeDocker().client, fakeGitHub(installations).client)
  const { send } = await signIn(app)
  await send('POST', '/api/github/refresh')
  const create = async (key: string, repo: string, chosen: { privateAttachments?: boolean } = {}) => {
    const created = await send('POST', '/api/projects', { key, name: key, repo, defaultRunnerId: null, ...chosen })
    return ((await created.json()) as ProjectResponse).project.privateAttachments
  }

  expect(await create('OPEN', 'Octo-Org/Open')).toBe(false)
  expect(await create('SECRET', 'octo-org/secret')).toBe(true)
  expect(await create('SHOWN', 'octo-org/secret', { privateAttachments: false })).toBe(false)
  expect(await create('HIDDEN', 'octo-org/open', { privateAttachments: true })).toBe(true)

  const edited = await send('PATCH', '/api/projects/OPEN', { privateAttachments: true, previews: 'captures' })
  expect(((await edited.json()) as ProjectResponse).project).toMatchObject({
    privateAttachments: true,
    previews: 'captures',
  })
})

it("lists a Project's Personas and invalid files, and the Built-in ones alone when GitHub is down", async () => {
  const github = fakeGitHub()
  const { app } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  const read = async () => personasResponseSchema.parse(await (await send('GET', '/api/projects/WEB/personas')).json())
  const folder = 'octo-org/web:.loveseat/personas'
  github.files
    .set(`${folder}/game-designer.md`, '---\nname: Game Designer\nphases: [review]\n---\nYou care about play.')
    .set(`${folder}/broken.md`, 'No frontmatter.')

  const { personas, invalid, repositoryRead } = await read()
  expect(repositoryRead).toBe(true)
  expect(personas.filter(({ builtIn }) => !builtIn).map(({ slug }) => slug)).toEqual(['game-designer'])
  expect(invalid.map(({ file }) => file)).toEqual(['broken.md'])

  github.files.set(`${folder}/broken.md`, new Error('GitHub is down.'))
  const down = await read()
  expect(down).toMatchObject({ repositoryRead: false, invalid: [] })
  expect(down.personas.every(({ builtIn }) => builtIn)).toBe(true)
})

it("lists a Project's skills", async () => {
  const github = fakeGitHub()
  const { app } = testApp({}, fakeDocker().client, github.client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  github.files.set(
    'octo-org/web:.agents/skills/release-notes/SKILL.md',
    '---\nname: Release notes\ndescription: Writes the release notes.\n---\nSteps.',
  )

  const answer = skillsResponseSchema.parse(await (await send('GET', '/api/projects/WEB/skills')).json())

  expect(answer).toEqual({
    skills: [
      {
        slug: 'release-notes',
        name: 'Release notes',
        description: 'Writes the release notes.',
        path: '.agents/skills/release-notes/SKILL.md',
      },
    ],
    invalid: [],
    repositoryRead: true,
  })
  expect((await send('GET', '/api/projects/NOPE/skills')).status).toBe(404)
})
