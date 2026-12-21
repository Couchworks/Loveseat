import { sampleConfig, sampleGitHub } from './data/config'
import { createKit } from './data/kit'
import { sampleProjects } from './data/projects'
import { sampleRunners } from './data/runners'
import { standaloneRuns } from './data/runs'
import { sampleUser } from './data/user'
import { acme1 } from './data/workItems/acme1'
import { acme2 } from './data/workItems/acme2'
import { acme3 } from './data/workItems/acme3'
import { acme4 } from './data/workItems/acme4'
import { acme5 } from './data/workItems/acme5'
import { acme6 } from './data/workItems/acme6'
import { docs1 } from './data/workItems/docs1'
import { docs2 } from './data/workItems/docs2'
import { docs3 } from './data/workItems/docs3'
import type { SampleStore } from './types'

/** A fresh sample, signed in; the Preview makes one per page load, so nothing a User does outlives a reload. */
export function createSampleStore(): SampleStore {
  const config = sampleConfig()
  const runners = sampleRunners()
  const [acme, docs] = sampleProjects()
  const kit = createKit(runners, config)
  const workItems = [
    ...[acme1, acme2, acme3, acme4, acme5, acme6].map((make) => make(kit, acme)),
    ...[docs1, docs2, docs3].map((make) => make(kit, docs)),
  ]
  standaloneRuns(kit, 16)
  const { runs, events, nextId } = kit.done(workItems)
  return {
    signedIn: true,
    user: sampleUser(),
    config,
    github: sampleGitHub(),
    projects: [acme, docs],
    runners,
    runs,
    workItems,
    events,
    nextId,
  }
}
