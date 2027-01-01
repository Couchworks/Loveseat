import { sampleConfig, sampleGitHub } from './seed/config'
import { createKit } from './seed/kit'
import { sampleProjects } from './seed/projects'
import { runnerIds, sampleRunners } from './seed/runners'
import { standaloneRuns } from './seed/runs'
import { sampleUser } from './seed/user'
import { acme1 } from './seed/workItems/acme1'
import { acme2 } from './seed/workItems/acme2'
import { acme3 } from './seed/workItems/acme3'
import { acme4 } from './seed/workItems/acme4'
import { acme5 } from './seed/workItems/acme5'
import { acme6 } from './seed/workItems/acme6'
import { acme7 } from './seed/workItems/acme7'
import { acme8 } from './seed/workItems/acme8'
import { acme9 } from './seed/workItems/acme9'
import { acme10 } from './seed/workItems/acme10'
import { acme11 } from './seed/workItems/acme11'
import { docs1 } from './seed/workItems/docs1'
import { docs2 } from './seed/workItems/docs2'
import { docs3 } from './seed/workItems/docs3'
import { docs4 } from './seed/workItems/docs4'
import { lantern1 } from './seed/workItems/lantern1'
import type { SampleStore } from './types'

/** A fresh sample, signed in; the Preview makes one per page load, so nothing a User does outlives a reload. */
export function createSampleStore(): SampleStore {
  const config = sampleConfig()
  const runners = sampleRunners()
  const [acme, docs, lantern] = sampleProjects()
  const defaultRunnerId = runnerIds.claudeSubscription
  const kit = createKit(runners, config, defaultRunnerId)
  const workItems = [
    ...[acme1, acme2, acme3, acme4, acme5, acme6, acme7, acme8, acme9, acme10, acme11].map((make) => make(kit, acme)),
    ...[docs1, docs2, docs3, docs4].map((make) => make(kit, docs)),
    lantern1(kit, lantern),
  ]
  standaloneRuns(kit, 16)
  const { runs, events, nextId, nextRunId } = kit.done(workItems)
  return {
    signedIn: true,
    user: sampleUser(),
    config,
    github: sampleGitHub(),
    projects: [acme, docs, lantern],
    runners,
    defaultRunnerId,
    runs,
    workItems,
    events,
    nextId,
    nextRunId,
  }
}
