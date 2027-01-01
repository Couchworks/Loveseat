import type { Runner } from '@loveseat/shared'
import { found, SampleProblem } from '../problem'
import { now } from '../time'
import type { SampleHandlers, SampleStore } from '../types'

export const runnerOf = (store: SampleStore, id: string) =>
  found(store.runners.find((runner) => runner.id === Number(id)))

const signInCommandOf = (runner: Pick<Runner, 'vendor' | 'id'>) =>
  `docker run -it --rm -v loveseat-${runner.vendor}-sample${runner.id}:/${runner.vendor} loveseat-worker-${runner.vendor} ${runner.vendor === 'claude' ? 'claude auth login' : 'codex login --device-auth'}`

export const runnerHandlers: Pick<
  SampleHandlers,
  | 'GET /api/runners'
  | 'POST /api/runners'
  | 'PUT /api/runners/default'
  | 'PATCH /api/runners/:id'
  | 'DELETE /api/runners/:id'
  | 'POST /api/runners/:id/check'
> = {
  'GET /api/runners': (store) => ({ runners: store.runners, defaultRunnerId: store.defaultRunnerId }),
  'POST /api/runners': (store, { body }) => {
    const id = store.nextId++
    const vendor = body.vendor ?? 'claude'
    const runner: Runner = {
      id,
      name: body.name,
      vendor,
      authKind: body.authKind,
      concurrency: body.concurrency,
      signInCommand: body.authKind === 'subscription' ? signInCommandOf({ vendor, id }) : null,
      signIn: null,
      createdAt: now(),
    }
    store.runners.push(runner)
    return { runner }
  },
  'PUT /api/runners/default': (store, { body }) => {
    if (body.runnerId !== null && !store.runners.some((runner) => runner.id === body.runnerId)) {
      throw new SampleProblem(400, 'No such Runner.')
    }
    store.defaultRunnerId = body.runnerId
    return { defaultRunnerId: store.defaultRunnerId }
  },
  'PATCH /api/runners/:id': (store, { params, body }) => {
    const runner = runnerOf(store, params.id)
    if (body.name !== undefined) runner.name = body.name
    if (body.concurrency !== undefined) runner.concurrency = body.concurrency
    return { runner }
  },
  'DELETE /api/runners/:id': (store, { params }) => {
    const runner = runnerOf(store, params.id)
    store.runners = store.runners.filter((one) => one !== runner)
    if (store.defaultRunnerId === runner.id) store.defaultRunnerId = null
    for (const project of store.projects) {
      if (project.defaultRunnerId === runner.id) project.defaultRunnerId = null
      project.phaseRunners = Object.fromEntries(
        Object.entries(project.phaseRunners).filter(([, id]) => id !== runner.id),
      )
    }
    return { ok: true }
  },
  // A sample volume has no sign-in, so a check finds a subscription Runner as it was, or signed out.
  'POST /api/runners/:id/check': (store, { params }) => {
    const runner = runnerOf(store, params.id)
    if (runner.authKind === 'subscription') {
      runner.signIn = {
        state: runner.signIn?.state ?? 'signed_out',
        expiresAt: runner.signIn?.expiresAt ?? null,
        checkedAt: now(),
      }
    }
    return { runner }
  },
}
