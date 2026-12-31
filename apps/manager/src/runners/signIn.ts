import type { SignInState, Vendor } from '@loveseat/shared'
import type { Config } from '../config.ts'
import type { Db } from '../db/index.ts'
import type { RunnerRow } from '../db/schema.ts'
import type { DockerClient } from '../executor/docker.ts'
import { updateSignIn } from './store.ts'
import { homeOf, signInCommandOf } from './volume.ts'

const freshFor = 5 * 60_000
const checkTimeout = 30_000

const statusCommand: Record<Vendor, string[]> = {
  claude: ['claude', 'auth', 'status', '--json'],
  codex: ['codex', 'login', 'status'],
}

type Checked = { state: SignInState; expiresAt: string | null }

/** Reads what each CLI's status command printed; anything it can't read is `unknown`, which blocks nothing. */
export function readSignIn(vendor: Vendor, exitCode: number, output: string): Checked {
  if (vendor === 'codex') {
    if (/Logged in/.test(output) && exitCode === 0) return { state: 'signed_in', expiresAt: null }
    return { state: /Not logged in/.test(output) ? 'signed_out' : 'unknown', expiresAt: null }
  }
  try {
    const status = JSON.parse(output.slice(output.indexOf('{'), output.lastIndexOf('}') + 1))
    if (typeof status.loggedIn !== 'boolean') return { state: 'unknown', expiresAt: null }
    const expiresAt = typeof status.loginExpiresAt === 'string' ? status.loginExpiresAt : null
    return { state: status.loggedIn ? 'signed_in' : 'signed_out', expiresAt }
  } catch {
    return { state: 'unknown', expiresAt: null }
  }
}

export const signedOutMessage = (runner: RunnerRow, image: string) =>
  `Runner ${runner.name} is signed out; sign it in with \`${signInCommandOf(runner.vendor, runner.volumeName!, image)}\`, then Retry.`

/**
 * Checks a subscription Runner's sign-in in a short-lived container on its volume, at most every few minutes,
 * and keeps what it found on the Runner.
 */
export function createSignInChecks({ db, docker, config }: { db: Db; docker: DockerClient; config: Config }) {
  const underWay = new Map<number, Promise<RunnerRow>>()

  async function probe(runner: RunnerRow): Promise<Checked> {
    const container = await docker.start({
      name: `loveseat-sign-in-${runner.id}-${Date.now()}`,
      image: config.workerImages[runner.vendor],
      env: {},
      labels: { 'loveseat.sign-in': String(runner.id) },
      volumes: [{ name: runner.volumeName!, target: homeOf[runner.vendor], readOnly: false }],
      network: config.workerNetwork,
      extraHosts: [],
      command: statusCommand[runner.vendor],
    })
    const timer = setTimeout(() => void container.kill(), checkTimeout)
    try {
      const lines: string[] = []
      for await (const { line } of container.output()) lines.push(line)
      return readSignIn(runner.vendor, await container.wait(), lines.join('\n'))
    } finally {
      clearTimeout(timer)
      await container.remove()
    }
  }

  function check(runner: RunnerRow): Promise<RunnerRow> {
    const running = underWay.get(runner.id)
    if (running) return running
    const checking = probe(runner)
      .catch((error): Checked => {
        console.error(`Could not check the sign-in of Runner ${runner.name}:`, error)
        return { state: 'unknown', expiresAt: null }
      })
      .then(({ state, expiresAt }) => updateSignIn(db, runner.id, state, expiresAt) ?? runner)
      .finally(() => underWay.delete(runner.id))
    underWay.set(runner.id, checking)
    return checking
  }

  // Only a sign-in is trusted for a while: a Runner found signed out is checked again at once, after its User signs in.
  const isFresh = (runner: RunnerRow) =>
    runner.signInState === 'signed_in' &&
    runner.signInCheckedAt !== null &&
    Date.now() - Date.parse(runner.signInCheckedAt) < freshFor

  return {
    check,
    /** The Runner as of a check at most a few minutes old. */
    current: (runner: RunnerRow) => (isFresh(runner) ? Promise.resolve(runner) : check(runner)),
    /** Starts a check of each subscription Runner whose last one is older than a few minutes, without waiting. */
    refreshStale(runners: RunnerRow[]) {
      for (const runner of runners) {
        const checkedAt = runner.signInCheckedAt ? Date.parse(runner.signInCheckedAt) : 0
        if (runner.volumeName && Date.now() - checkedAt >= freshFor) void check(runner)
      }
    },
  }
}

export type SignInChecks = ReturnType<typeof createSignInChecks>
