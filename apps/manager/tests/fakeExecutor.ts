import { playOf, type Play } from '../../../worker/stub/play.mjs'
import { loadConfig } from '../src/config.ts'
import { openDb } from '../src/db/index.ts'
import type { RunRow } from '../src/db/schema.ts'
import { createIntake } from '../src/intake/intake.ts'
import { createProject } from '../src/projects/store.ts'
import { createRunner } from '../src/runners/store.ts'
import { findRunRow, runsWithStatus, updateRun } from '../src/runs/store.ts'
import { workItemDetails } from '../src/workItems/details.ts'
import { findWorkItemByKey } from '../src/workItems/store.ts'
import { fakeGitHub } from './fakeGitHub.ts'

export type Agent = (run: RunRow, workItem: string) => Play

export const stubAgent =
  (env: Record<string, string> = {}): Agent =>
  (_run, workItem) =>
    playOf(workItem, env)

/** The flow engine with an executor that plays each queued Run at once, as the stub worker would by default. */
export function flowWithFakeExecutor(stubEnv: Record<string, string> = {}) {
  const config = loadConfig({ NODE_ENV: 'test', PUBLIC_URL: 'https://sofa.test' })
  const db = openDb(':memory:')
  const github = fakeGitHub()
  const cancel = async (runId: number) => {
    updateRun(db, runId, { status: 'cancelled' })
  }
  const intake = createIntake({ db, config, github: github.client, kick: () => {}, cancel })
  const runner = createRunner(db, { name: 'Claude', authKind: 'api_key', apiKey: 'sk-ant-test', concurrency: 2 }, 'k')
  const project = { key: 'WEB', name: 'Website', repo: 'octo-org/web', label: 'sofa', installationId: 42 }
  createProject(db, { ...project, defaultRunnerId: runner.id })

  const stub = stubAgent(stubEnv)

  async function playRun(run: RunRow, agent: Agent = stub) {
    updateRun(db, run.id, { status: 'running' })
    const play = agent(run, intake.readWorkItem(findRunRow(db, run.id)!))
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
    github,
    label: () => intake.issueLabeled(project.repo, 'sofa', { number: 7, title: 'Add a dark mode', body: 'Dark mode.' }),
    found: () => findWorkItemByKey(db, 'WEB-1')!,
    details: () => workItemDetails(db, findWorkItemByKey(db, 'WEB-1')!.item.id),
    queued: () => runsWithStatus(db, 'queued'),
    playRun,
    play,
  }
}
