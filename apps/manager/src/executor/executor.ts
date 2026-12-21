import type { RunStatus, TranscriptEntry } from '@loveseat/shared'
import { claudeEntries } from '../claude/adapter.ts'
import { codexAdapter } from '../codex/adapter.ts'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { RunnerRow, RunRow } from '../db/schema.ts'
import { apiKeyOf, findRunner } from '../runners/store.ts'
import type { Live } from '../runs/live.ts'
import { appendEvent, findRun, findRunRow, nextSeq, runsWithStatus, updateRun } from '../runs/store.ts'
import { containerSpecOf } from './containerSpec.ts'
import type { DockerClient, OutputLine, WorkerContainer } from './docker.ts'
import { createForwards, type Forwards } from '../forward/forwards.ts'
import { signedOutMessage, type SignInChecks } from '../runners/signIn.ts'
import { adHocHooks, type RunHooks } from './hooks.ts'
import { createProjectImages } from './projectImages.ts'
import { isActive } from '../runs/status.ts'
import { scrubberOf } from './scrub.ts'

type Job = {
  runnerId: number
  container: WorkerContainer | null
  cancelled: boolean
  abort: AbortController
  done?: Promise<void>
}
type Result = Extract<TranscriptEntry, { kind: 'result' }>
type Ending = { status: RunStatus; exitCode?: number | null; error?: string | null; result?: Result | null }

export type Executor = ReturnType<typeof createExecutor>

const adapterOf = (run: RunRow) => (run.vendor === 'codex' ? codexAdapter(run.model) : claudeEntries)

export function createExecutor({
  db,
  docker,
  live,
  config,
  hooks = adHocHooks(config),
  forwards = createForwards(),
  signIns = null,
}: {
  db: Db
  docker: DockerClient
  live: Live
  config: Config
  hooks?: RunHooks
  forwards?: Forwards
  /** Checks a subscription Runner's sign-in before its Runs start; null skips the check. */
  signIns?: SignInChecks | null
}) {
  const jobs = new Map<number, Job>()
  const running = new Set<Promise<void>>()

  const track = (work: Promise<void>) => {
    running.add(work)
    void work.finally(() => running.delete(work))
  }
  // One per executor, so Runs that need the same image share its build.
  const projectImages = createProjectImages({ docker, config, track })

  const publishStatus = (runId: number) => {
    const run = findRun(db, runId)
    if (run) live.publish(runId, { type: 'status', run })
  }

  const end = (runId: number, { status, exitCode = null, error = null, result = null }: Ending) => {
    updateRun(db, runId, {
      status,
      exitCode,
      error,
      endedAt: new Date().toISOString(),
      ...(result && {
        costUsd: result.costUsd,
        durationMs: result.durationMs,
        inputTokens: result.inputTokens + result.cacheReadTokens + result.cacheWriteTokens,
        outputTokens: result.outputTokens,
      }),
    })
    publishStatus(runId)
    track(hooks.ended(runId).catch((error) => console.error(`After Run ${runId} ended:`, error)))
  }

  async function execute(run: RunRow, runner: RunnerRow, job: Job) {
    updateRun(db, run.id, { status: 'running', startedAt: new Date().toISOString() })
    publishStatus(run.id)

    const apiKey = apiKeyOf(runner, config.secretKey)
    const forwardToken = apiKey ? forwards.open(runner.vendor, apiKey) : null
    let scrub = scrubberOf([apiKey, forwardToken, config.githubToken])
    let seq = nextSeq(db, run.id)
    let result: Result | null = null
    const entriesOf = adapterOf(run)
    const append = (entry: TranscriptEntry) => {
      if (entry.kind === 'result') result = entry
      live.publish(run.id, { type: 'entry', event: appendEvent(db, run.id, seq++, entry) })
    }
    const say = (text: string) => append({ kind: 'system', text: scrub(text) })
    const record = ({ stream, line }: OutputLine) => {
      const clean = scrub(line)
      const entries: TranscriptEntry[] =
        stream === 'stdout' ? entriesOf(clean) : clean.trim() ? [{ kind: 'system', text: clean }] : []
      entries.forEach(append)
    }

    try {
      const signedIn = runner.volumeName && signIns ? await signIns.current(runner) : runner
      if (signedIn.signInState === 'signed_out') {
        throw new Error(signedOutMessage(signedIn, config.workerImages[runner.vendor]))
      }
      const dockerfile = await hooks.projectDockerfile(findRunRow(db, run.id)!)
      const image = dockerfile
        ? await projectImages.imageFor({
            projectKey: dockerfile.projectKey,
            vendor: runner.vendor,
            dockerfile: dockerfile.text,
            say,
            signal: job.abort.signal,
          })
        : config.workerImages[runner.vendor]
      if (job.cancelled) throw new Error('Cancelled.')
      // After the build, so the GitHub token it mints keeps its full hour.
      const prepared = await hooks.prepare(findRunRow(db, run.id)!)
      scrub = scrubberOf([apiKey, forwardToken, config.githubToken, ...prepared.secrets])
      const container = await docker.start(containerSpecOf(run, runner, image, forwardToken, prepared.env, config))
      job.container = container
      updateRun(db, run.id, { containerId: container.id })
      if (job.cancelled) await container.kill()
      for await (const line of container.output()) record(line)
      const exitCode = await container.wait()
      await container.remove()
      const ended = result as Result | null
      const status = job.cancelled ? 'cancelled' : exitCode === 0 && !ended?.isError ? 'succeeded' : 'failed'
      const problem = status === 'succeeded' ? hooks.problemWith(findRunRow(db, run.id)!) : null
      end(run.id, { status: problem ? 'failed' : status, exitCode, error: problem, result: ended })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      // A cancel aborts whatever the Run was waiting on; that rejection is the cancel itself, not an error.
      end(run.id, job.cancelled ? { status: 'cancelled', result } : { status: 'failed', error: scrub(message), result })
    } finally {
      if (forwardToken) forwards.close(forwardToken)
    }
  }

  function kick() {
    for (const run of runsWithStatus(db, 'queued')) {
      if (jobs.has(run.id)) continue
      const runner = run.runnerId ? findRunner(db, run.runnerId) : null
      if (!runner) {
        end(run.id, { status: 'failed', error: 'Its Runner no longer exists.' })
        continue
      }
      const busy = [...jobs.values()].filter((job) => job.runnerId === runner.id).length
      if (busy >= runner.concurrency) continue

      const job: Job = { runnerId: runner.id, container: null, cancelled: false, abort: new AbortController() }
      jobs.set(run.id, job)
      const done = execute(run, runner, job).finally(() => {
        jobs.delete(run.id)
        kick()
      })
      job.done = done
      track(done)
    }
  }

  async function cancel(runId: number) {
    const job = jobs.get(runId)
    if (job) {
      job.cancelled = true
      job.abort.abort()
      await job.container?.kill()
      await job.done
      return
    }
    const run = findRunRow(db, runId)
    if (run && isActive(run.status)) end(runId, { status: 'cancelled' })
  }

  // A Run that was running when the manager stopped has lost its output stream, so it is failed rather than resumed.
  async function recover() {
    for (const run of runsWithStatus(db, 'running')) {
      if (run.containerId) await docker.remove(run.containerId).catch(() => undefined)
      end(run.id, { status: 'failed', error: 'The manager restarted while the Run was running.' })
    }
    kick()
  }

  async function idle() {
    while (running.size > 0) await Promise.allSettled(running)
  }

  return { kick, cancel, recover, idle, busy: () => running.size > 0 }
}
