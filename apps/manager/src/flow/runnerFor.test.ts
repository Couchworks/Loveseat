import { expect, it } from 'vitest'
import { flowWithFakeExecutor } from '../../tests/fakeExecutor.ts'
import { createProject, findProjectByKey, updateProject } from '../projects/store.ts'
import { setSiteDefaultRunner } from '../runners/siteDefault.ts'
import { createRunner, findRunner } from '../runners/store.ts'
import { updateRun } from '../runs/store.ts'
import { runnerFor } from './runnerFor.ts'

it("runs a pinned Phase on its Runner and the vendor's model, the rest on the default, and a Retry on the pinned one", async () => {
  const flow = flowWithFakeExecutor()
  const codex = createRunner(
    flow.db,
    { name: 'Codex', vendor: 'codex', authKind: 'api_key', apiKey: 'sk-proj-test', concurrency: 2 },
    'k',
  )
  updateProject(flow.db, findProjectByKey(flow.db, 'WEB')!.id, { phaseRunners: { review: codex.id } })

  await flow.label()
  for (let [next] = flow.queued(); next.role !== 'Lead'; [next] = flow.queued()) await flow.playRun(next)
  const [lead] = flow.queued()
  updateRun(flow.db, lead.id, { status: 'failed', error: 'The container died.' })
  await flow.intake.hooks.ended(lead.id)
  expect(flow.details().workItem).toMatchObject({ phase: 'review', status: 'failed' })
  await flow.intake.retry(flow.found())
  await flow.play()

  const runs = flow.details().runs.reverse()
  expect(runs.slice(0, 6).map((run) => `${run.role} ${run.runnerName} ${run.vendor} ${run.model}`)).toEqual([
    'Triager Claude claude haiku',
    'Builder Claude claude opus',
    'Correctness Reviewer Codex codex gpt-6.3-astra',
    'Standards Reviewer Codex codex gpt-6.2-sol',
    'Lead Codex codex gpt-6.3-astra',
    'Lead Codex codex gpt-6.3-astra',
  ])
  expect(runs.slice(0, 6).map((run) => `${run.level} ${run.effort}`)).toEqual([
    'easy low',
    'hard high',
    'hard high',
    'medium medium',
    'hard high',
    'hard high',
  ])
  expect(runs.slice(6).every((run) => run.vendor === (run.role === 'Builder' ? 'claude' : 'codex'))).toBe(true)
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })
})

it('runs a Project on the site default when it has no Runner of its own, and follows the site default as it changes', async () => {
  const flow = flowWithFakeExecutor()
  const claude = findRunner(flow.db, findProjectByKey(flow.db, 'WEB')!.defaultRunnerId!)!
  const codex = createRunner(
    flow.db,
    { name: 'Codex', vendor: 'codex', authKind: 'api_key', apiKey: 'sk-proj-test', concurrency: 2 },
    'k',
  )
  updateProject(flow.db, findProjectByKey(flow.db, 'WEB')!.id, { defaultRunnerId: null })

  await flow.label()
  expect(flow.details().workItem).toMatchObject({ phase: 'triage', status: 'failed' })
  expect(flow.details().workItem.waitReason).toMatch(/WEB is set to the site default Runner, and none is set.*Runners/)

  setSiteDefaultRunner(flow.db, codex.id)
  await flow.intake.retry(flow.found())
  const [triage] = flow.queued()
  expect(triage).toMatchObject({ runnerId: codex.id, vendor: 'codex', model: 'gpt-6.1-terra' })

  setSiteDefaultRunner(flow.db, claude.id)
  await flow.playRun(triage)
  expect(flow.details().runs.find((run) => run.id === triage.id)).toMatchObject({ runnerName: 'Codex' })
  expect(flow.queued()[0]).toMatchObject({ runnerId: claude.id, vendor: 'claude' })

  const own = createProject(flow.db, {
    key: 'API',
    name: 'API',
    repo: 'octo-org/api',
    label: 'loveseat',
    installationId: 42,
    defaultRunnerId: codex.id,
  })
  expect(runnerFor(flow.db, own, 'plan')?.id).toBe(codex.id)
})
