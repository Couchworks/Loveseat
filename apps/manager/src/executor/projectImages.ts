import { repositoryGuideUrl, type Vendor } from '@loveseat/shared'
import type { Config } from '../config.ts'
import { ImageBuildFailed, type DockerClient } from './docker.ts'
import {
  buildsOnWorker,
  buildTimeoutMs,
  dockerfileToBuild,
  durationText,
  oneLine,
  projectImageLabel,
  projectImageLabels,
  projectImageTag,
} from './projectDockerfile.ts'

export type ImageRequest = {
  projectKey: string
  vendor: Vendor
  dockerfile: string
  /** Writes a system line to the Run's transcript. */
  say: (text: string) => void
  /** Aborted when the Run is cancelled: it stops waiting, but a shared build carries on. */
  signal: AbortSignal
}

/** Resolves to the image's ID rather than its tag, since another Run's build may move the tag before this Run starts. */
export type ProjectImages = { imageFor(request: ImageRequest): Promise<string> }

type Build = { promise: Promise<string>; timeout: AbortSignal }

const notOnWorker = `.loveseat/Dockerfile must build its final stage FROM \${LOVESEAT_WORKER}, the worker image Loveseat passes in; see ${repositoryGuideUrl}#a-custom-worker-image.`
const notWorkerUser =
  "The Project's image from .loveseat/Dockerfile doesn't end as USER worker; check its last line for a trailing \\."
const tookTooLong = `The Project's image took longer than ${buildTimeoutMs / 60_000} minutes to build from .loveseat/Dockerfile.`

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    void promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

const outputText = ({ output, omitted }: ImageBuildFailed) =>
  [omitted > 0 ? `Build output, last ${output.length} lines:` : 'Build output:', ...output].join('\n')

export function createProjectImages({
  docker,
  config,
  track,
  timeoutMs = buildTimeoutMs,
}: {
  docker: DockerClient
  config: Config
  /** Lets the executor's idle() wait for a build that every Run stopped waiting on. */
  track: (work: Promise<void>) => void
  timeoutMs?: number
}): ProjectImages {
  const builds = new Map<string, Build>()

  function startBuild(key: string, tag: string, built: string, workerImage: string, labels: Record<string, string>) {
    // Its own time limit, never a Run's signal: other Runs may be waiting on the same build.
    const timeout = AbortSignal.timeout(timeoutMs)
    const promise = (async () => {
      const { id } = await docker.buildImage({
        dockerfile: built,
        tag,
        buildArgs: { LOVESEAT_WORKER: workerImage },
        labels,
        signal: timeout,
      })
      if ((await docker.inspectImage(id))?.user !== 'worker') throw new Error(notWorkerUser)
      return id
    })().finally(() => builds.delete(key))
    const build = { promise, timeout }
    builds.set(key, build)
    track(
      promise.then(
        () => {},
        () => {},
      ),
    )
    return build
  }

  async function imageFor({ projectKey, vendor, dockerfile, say, signal }: ImageRequest) {
    const tell = (text: string) => signal.aborted || say(text)
    if (!buildsOnWorker(dockerfile)) throw new Error(notOnWorker)
    const built = dockerfileToBuild(dockerfile)
    const workerImage = config.workerImages[vendor]
    const worker = await docker.inspectImage(workerImage)
    if (!worker)
      throw new Error(`The worker image ${workerImage} isn't on this host; build it as deploy/README.md says.`)

    const tag = projectImageTag(projectKey, vendor)
    const labels = projectImageLabels(projectKey, built, worker.id)
    const current = await docker.inspectImage(tag)
    if (current?.labels[projectImageLabel] === labels[projectImageLabel] && current.user === 'worker') {
      tell(`Using the Project's image ${tag}.`)
      return current.id
    }

    const key = `${tag} ${labels[projectImageLabel]}`
    const build = builds.get(key) ?? startBuild(key, tag, built, workerImage, labels)
    tell("Building the Project's image from .loveseat/Dockerfile…")
    const started = Date.now()
    let id: string
    try {
      id = await raceAbort(build.promise, signal)
    } catch (error) {
      if (signal.aborted) throw error
      if (error instanceof ImageBuildFailed && error.output.length > 0) tell(outputText(error))
      if (build.timeout.aborted) throw new Error(tookTooLong, { cause: error })
      if (error instanceof ImageBuildFailed) {
        throw new Error(`The Project's image failed to build from .loveseat/Dockerfile: ${oneLine(error.message)}`, {
          cause: error,
        })
      }
      throw error
    }
    tell(`Built the Project's image in ${durationText(Date.now() - started)}.`)
    return id
  }

  return { imageFor }
}
