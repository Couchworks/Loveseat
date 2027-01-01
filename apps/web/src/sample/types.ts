import type {
  ApiRoute,
  ApiRoutes,
  Attachment,
  ConfigResponse,
  Contribution,
  Finding,
  GitHubResponse,
  PhaseRun,
  Project,
  Question,
  Run,
  RunEvent,
  Runner,
  User,
  WorkItem,
} from '@loveseat/shared'

export type SampleWorkItem = {
  workItem: WorkItem
  phaseRuns: PhaseRun[]
  contributions: Contribution[]
  questions: Question[]
  findings: Finding[]
  attachments: Attachment[]
}

export type SampleStore = {
  signedIn: boolean
  user: User
  config: ConfigResponse
  github: GitHubResponse
  projects: Project[]
  runners: Runner[]
  /** The site default Runner, which Projects with a null `defaultRunnerId` run on. */
  defaultRunnerId: number | null
  runs: Run[]
  workItems: SampleWorkItem[]
  events: Map<number, RunEvent[]>
  nextId: number
  /** Runs count on their own, as in the manager, so a new Run follows the newest. */
  nextRunId: number
}

export type SampleRequest<R extends ApiRoute> = {
  params: Record<string, string>
  query: ApiRoutes[R]['query']
  body: ApiRoutes[R]['body']
}

/** One answer per route: a route added to ApiRoutes without a sample answer fails typecheck. */
export type SampleHandlers = {
  [R in ApiRoute]: (store: SampleStore, request: SampleRequest<R>) => ApiRoutes[R]['response']
}
