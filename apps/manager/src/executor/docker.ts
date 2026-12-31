export type VolumeMount = { name: string; target: string; readOnly: boolean }

export type ContainerSpec = {
  name: string
  image: string
  env: Record<string, string>
  labels: Record<string, string>
  volumes: VolumeMount[]
  network: string | null
  extraHosts: string[]
  /** In bytes, with no swap on top; without it, the container has no memory limit. */
  memory?: number | null
  /** Runs this instead of a Run, as the entrypoint allows: a sign-in check. */
  command?: string[]
}

export type OutputLine = { stream: 'stdout' | 'stderr'; line: string }

export type WorkerContainer = {
  id: string
  /** Ends once the container exits and its output is drained. */
  output(): AsyncIterable<OutputLine>
  wait(): Promise<number>
  kill(): Promise<void>
  remove(): Promise<void>
}

export type DockerClient = {
  start(spec: ContainerSpec): Promise<WorkerContainer>
  remove(containerId: string): Promise<void>
  /** Does nothing when there is no such volume; throws while a container still uses it. */
  removeVolume(name: string): Promise<void>
  createVolume(name: string, labels: Record<string, string>): Promise<void>
  /** Null when there is no such volume. */
  inspectVolume(name: string): Promise<{ labels: Record<string, string> } | null>
  /** Null when there is no such image. */
  inspectImage(name: string): Promise<ImageFacts | null>
  /** Throws ImageBuildFailed with Docker's error and the build's last lines. */
  buildImage(build: ImageBuild): Promise<{ id: string }>
}

export type ImageFacts = { id: string; labels: Record<string, string>; user: string }

export type ImageBuild = {
  dockerfile: string
  tag: string
  buildArgs: Record<string, string>
  labels: Record<string, string>
  signal: AbortSignal
}

/** `output` holds the build's last lines, after `omitted` earlier ones. */
export class ImageBuildFailed extends Error {
  output: string[] = []
  omitted = 0
}
