export type ContainerSpec = {
  name: string
  image: string
  env: Record<string, string>
  labels: Record<string, string>
  volume: { name: string; target: string } | null
  network: string | null
  extraHosts: string[]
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
  removeVolume(name: string): Promise<void>
}
