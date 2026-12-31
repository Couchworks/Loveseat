import type { ProjectResponse } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { storeListing } from '../src/privateFiles/store.ts'
import { findProjectByKey, updateProject } from '../src/projects/store.ts'
import { setUpProject } from './agent.ts'
import { flowWithFakeExecutor } from './fakeExecutor.ts'
import { fakeDocker } from './fakeDocker.ts'
import { fakeGitHub } from './fakeGitHub.ts'
import { signIn, testApp } from './testApp.ts'

const volume = 'loveseat-files-0a1b2c3d'
const commit = 'a1b2c3d'.padEnd(40, '0')

/** A Project whose private files were listed: one picture. */
function withPrivateFiles(stubEnv: Record<string, string> = {}) {
  const flow = flowWithFakeExecutor(stubEnv)
  const project = findProjectByKey(flow.db, 'WEB')!
  updateProject(flow.db, project.id, { privateFiles: true, filesVolume: volume })
  storeListing(flow.db, project.id, volume, [{ path: 'art/hero.png', size: 2048, sha: 'hero-blob' }], null)
  return flow
}

function commitHero(flow: ReturnType<typeof flowWithFakeExecutor>, branch: string) {
  flow.github.branches.set(`octo-org/web:${branch}`, {
    defaultTree: flow.github.putTree({ 'README.md': 'readme' }),
    commits: [{ sha: commit, tree: flow.github.putTree({ 'README.md': 'readme', 'assets/hero.png': 'hero-blob' }) }],
  })
}

it('fails Implement when a Part’s branch holds a private file, naming it and where it was found', async () => {
  const flow = withPrivateFiles({ LOVESEAT_STUB_TRACK: 'full', LOVESEAT_STUB_PARTS: '2' })
  await flow.label()
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')
  await flow.play()
  await flow.intake.approve(flow.found(), 'octo')
  commitHero(flow, 'loveseat/WEB-1-plan-3-part-2')

  await flow.play()

  const { workItem } = flow.details()
  expect(workItem).toMatchObject({ phase: 'implement', status: 'failed' })
  expect(workItem.waitReason).toContain(
    '1 private file of `WEB` is in the history of `loveseat/WEB-1-plan-3-part-2` on GitHub:\n\n' +
      '- `art/hero.png`, in commit `a1b2c3d` at `assets/hero.png`\n\n' +
      'The branch `loveseat/WEB-1-plan-3-part-2` is already on GitHub with these files in its history. Delete the branch on GitHub',
  )
})

it('fails Implement when GitHub cannot be read, and Retry checks again without building anew', async () => {
  const flow = withPrivateFiles()
  flow.github.branches.set('octo-org/web:loveseat/WEB-1', new Error('GitHub is down'))
  await flow.label()
  await flow.play()
  expect(flow.details().workItem).toMatchObject({
    phase: 'implement',
    status: 'failed',
    waitReason: "Loveseat couldn't check `loveseat/WEB-1` for private files: GitHub is down. Retry checks it again.",
  })

  flow.github.branches.delete('octo-org/web:loveseat/WEB-1')
  await flow.intake.retry(flow.found())
  await flow.play()

  const { phaseRuns, runs } = flow.details()
  const implement = phaseRuns.find((phaseRun) => phaseRun.phase === 'implement')!
  expect(runs.filter((run) => run.phaseRunId === implement.id)).toHaveLength(1)
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })
})

it('refuses to Accept a pull request whose branch holds a private file, merging nothing', async () => {
  const flow = withPrivateFiles({ LOVESEAT_STUB_PR: '12' })
  await flow.label()
  await flow.play()
  commitHero(flow, 'loveseat/WEB-1')

  await expect(flow.intake.accept(flow.found(), 'octo')).rejects.toThrow(
    '1 private file of `WEB` is in the history of `loveseat/WEB-1` on GitHub',
  )
  expect(flow.github.merges).toEqual([])
  expect(flow.details().workItem).toMatchObject({ status: 'waiting_validation' })
})

it('reads nothing from GitHub for a Project without private files', async () => {
  const flow = flowWithFakeExecutor({ LOVESEAT_STUB_PR: '12' })
  await flow.label()
  await flow.play()
  await flow.intake.accept(flow.found(), 'octo')

  expect(flow.details().workItem).toMatchObject({ status: 'done' })
  expect(flow.github.reads).toEqual({ branchCommits: 0, tree: 0 })
})

it('lists the volume’s files read-only, without a network, and removes the container', async () => {
  const listed = [
    JSON.stringify({ path: 'art/hero.png', size: 2048, sha: 'hero-blob' }),
    JSON.stringify({ path: 'recordings/run.mp4', size: 4096, sha: 'run-blob' }),
    JSON.stringify({ done: true, unreadable: [] }),
  ]
  const docker = fakeDocker((spec) => ({ lines: spec.labels['loveseat.files-list'] ? listed : [] }))
  const { app, db, services } = testApp({}, docker.client, fakeGitHub().client)
  const { send } = await signIn(app)
  await setUpProject(app, send)
  await send('PATCH', '/api/projects/WEB', { privateFiles: true })

  const refresh = await send('POST', '/api/projects/WEB/files/refresh')
  expect(refresh.status).toBe(202)
  expect(((await refresh.json()) as ProjectResponse).project.files).toMatchObject({ listing: true })
  await services.listings.ensure(findProjectByKey(db, 'WEB')!)

  const { project } = (await (await send('GET', '/api/projects/WEB')).json()) as ProjectResponse
  expect(project.files).toMatchObject({
    list: { count: 2, totalBytes: 6144, listedAt: expect.any(String) },
    listing: false,
    listProblem: null,
  })
  const [listing] = docker.started
  expect(listing).toMatchObject({
    network: 'none',
    volumes: [{ name: project.files!.volume, target: '/files', readOnly: true }],
  })
  expect(docker.removed).toEqual([listing.name])
})

/** Holds GitHub's answers about branches until `open` is called; `asked` resolves on the first question. */
function holdBranchReads(flow: ReturnType<typeof flowWithFakeExecutor>) {
  let open = () => {}
  let wasAsked = () => {}
  const gate = new Promise<void>((resolve) => (open = resolve))
  const asked = new Promise<void>((resolve) => (wasAsked = resolve))
  const branchCommits = flow.github.client.branchCommits
  flow.github.client.branchCommits = async (...args) => {
    const answer = await branchCommits(...args)
    wasAsked()
    await gate
    return answer
  }
  return { open, asked }
}

it('lets a Run again made during Implement’s check win over the check’s result', async () => {
  const flow = withPrivateFiles()
  commitHero(flow, 'loveseat/WEB-1')
  const held = holdBranchReads(flow)
  await flow.label()
  const playing = flow.play()
  await held.asked
  const checked = flow.details().phaseRuns.find((phaseRun) => phaseRun.phase === 'implement')!

  flow.github.branches.delete('octo-org/web:loveseat/WEB-1')
  await flow.intake.runAgain(flow.found(), 'implement')
  held.open()
  await playing

  const { phaseRuns, workItem } = flow.details()
  expect(phaseRuns.find((phaseRun) => phaseRun.id === checked.id)).toMatchObject({ status: 'stopped' })
  expect(workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })
})

it('lets a Send back made during Accept’s check win, merging nothing', async () => {
  const flow = withPrivateFiles({ LOVESEAT_STUB_PR: '12' })
  await flow.label()
  await flow.play()
  const held = holdBranchReads(flow)

  const accepting = flow.intake.accept(flow.found(), 'octo')
  await held.asked
  await expect(flow.intake.accept(flow.found(), 'octo')).rejects.toThrow('WEB-1 is being accepted already.')
  await flow.intake.sendBack(flow.found(), 'Not yet.', 'octo')
  held.open()

  await expect(accepting).rejects.toThrow("WEB-1 doesn't wait for validation.")
  expect(flow.github.merges).toEqual([])
  expect(flow.details().workItem).toMatchObject({ phase: 'implement' })
})
