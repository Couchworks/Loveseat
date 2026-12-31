import { playOf, showsCaptures, type Play, type Shown } from '../../../worker/stub/play.mjs'
import { loadConfig } from '../src/config.ts'
import { openDb } from '../src/db/index.ts'
import type { RunRow } from '../src/db/schema.ts'
import { createIntake } from '../src/intake/intake.ts'
import { createProject } from '../src/projects/store.ts'
import { createRunner } from '../src/runners/store.ts'
import { findRunRow, runsWithStatus, updateRun } from '../src/runs/store.ts'
import { workItemDetails } from '../src/workItems/details.ts'
import { findWorkItemByKey } from '../src/workItems/store.ts'
import { fakeArtifacts } from './fakeArtifacts.ts'
import { fakeGitHub } from './fakeGitHub.ts'

export type Agent = (run: RunRow, workItem: string, shown: Shown) => Play

export const stubAgent =
  (env: Record<string, string> = {}): Agent =>
  (_run, workItem, shown) =>
    playOf(workItem, env, shown)

const fieldOf = (text: string, name: string) => text.match(new RegExp(`\\*\\*${name}:\\*\\* (\\S+)`))?.[1] ?? null
const servedAt = (text: string) => text.match(/\*\*(?:Public|Private) URL:\*\* (\S+)/)![1]

/**
 * The flow engine with an executor that plays each queued Run at once, as the stub worker would by default.
 * `configEnv` adds to the manager's environment, such as the artifacts Worker's.
 */
export function flowWithFakeExecutor(stubEnv: Record<string, string> = {}, configEnv: Record<string, string> = {}) {
  const config = loadConfig({ NODE_ENV: 'test', PUBLIC_URL: 'https://loveseat.test', ...configEnv })
  const db = openDb(':memory:')
  const github = fakeGitHub()
  const artifacts = fakeArtifacts()
  const executor = {
    cancel: async (runId: number) => {
      updateRun(db, runId, { status: 'cancelled' })
    },
  }
  const intake = createIntake({
    db,
    config,
    github: github.client,
    artifacts: artifacts.client,
    kick: () => {},
    cancel: (runId) => executor.cancel(runId),
  })
  const runner = createRunner(db, { name: 'Claude', authKind: 'api_key', apiKey: 'sk-ant-test', concurrency: 2 }, 'k')
  const project = { key: 'WEB', name: 'Website', repo: 'octo-org/web', label: 'loveseat', installationId: 42 }
  createProject(db, { ...project, defaultRunnerId: runner.id })

  const stub = stubAgent(stubEnv)

  async function upload(run: RunRow, name: string, contentType: string, size: number) {
    const url = servedAt(await intake.attachmentUploadUrl(run, name, contentType))
    artifacts.files.set(url, { contentType, size })
    return url
  }

  /** What the stub's Showcase uploads, with the upload itself faked. */
  async function showcase(run: RunRow, workItem: string): Promise<Shown> {
<<<<<<< HEAD
    const screenshots = []
    for (const name of ['check-1.png', 'check-2.png']) {
      const url = fieldOf(await intake.attachmentUploadUrl(run, name, 'image/png'), '(?:Public|Private) URL')!
      artifacts.files.set(url, { contentType: 'image/png', size: 16360 })
      screenshots.push(url)
=======
    if (showsCaptures(workItem)) {
      const screenshots = [await upload(run, 'check-1.png', 'image/png', 16360)]
      return { screenshots, videos: [await upload(run, 'check-1.mp4', 'video/mp4', 4190)], captures: true }
>>>>>>> origin/loveseat/LOVE-26-plan-348-part-4
    }
    const screenshots = []
    for (const name of ['check-1.png', 'check-2.png']) screenshots.push(await upload(run, name, 'image/png', 16360))
    let preview = fieldOf(workItem, 'Preview')
    if (!preview && stubEnv.LOVESEAT_STUB_PREVIEW === '1')
      preview = fieldOf(await intake.previewUpload(run, 'site'), 'Preview')
    return { screenshots, preview }
  }

  async function playRun(run: RunRow, agent: Agent = stub) {
    updateRun(db, run.id, { status: 'running' })
    const running = findRunRow(db, run.id)!
    const workItem = await intake.readWorkItem(running)
    const shown = workItem.includes('**Phase:** showcase') ? await showcase(running, workItem) : {}
    const play = agent(run, workItem, shown)
    const current = findRunRow(db, run.id)!
    if (play.tool === 'ask') await intake.ask(current, String(play.input.question))
    else await intake.finish(current, String(play.input.summary), String(play.input.outcome), play.input.fields)
    updateRun(db, run.id, { status: 'succeeded' })
    await intake.hooks.ended(run.id)
  }

  /** Plays queued Runs until none is left; returns the roles that ran, in order. */
  async function play(agent: Agent = stub) {
    const roles: string[] = []
    for (let queued = runsWithStatus(db, 'queued'); queued.length > 0; queued = runsWithStatus(db, 'queued')) {
      roles.push(queued[0].role!)
      await playRun(queued[0], agent)
    }
    await intake.idle()
    return roles
  }

  return {
    db,
    intake,
    executor,
    github,
    artifacts,
    /** Labels the issue `loveseat`, which already has `labels`. */
    label: (...labels: string[]) =>
      intake.issueLabeled(project.repo, 'loveseat', {
        number: 7,
        title: 'Add a dark mode',
        body: 'Dark mode.',
        labels: labels.map((name) => ({ name })),
      }),
    found: () => findWorkItemByKey(db, 'WEB-1')!,
    details: () => workItemDetails(db, config, findWorkItemByKey(db, 'WEB-1')!.item.id),
    queued: () => runsWithStatus(db, 'queued'),
    playRun,
    play,
  }
}
