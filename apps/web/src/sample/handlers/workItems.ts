import type { WorkItemResponse } from '@loveseat/shared'
import { found } from '../problem'
import type { SampleHandlers, SampleStore, SampleWorkItem } from '../types'

export const byNewestUpdate = (items: SampleWorkItem[]) =>
  items.map((sample) => sample.workItem).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

export const sampleItemOf = (store: SampleStore, key: string) =>
  found(store.workItems.find((sample) => sample.workItem.key === key))

export function detailsOf(store: SampleStore, sample: SampleWorkItem): WorkItemResponse {
  const { workItem, phaseRuns, contributions, questions, findings, attachments } = sample
  const runs = store.runs.filter((run) => run.workItemKey === workItem.key).sort((a, b) => b.id - a.id)
  return { workItem, phaseRuns, runs, contributions, questions, findings, attachments }
}

export const workItemHandlers: Pick<SampleHandlers, 'GET /api/work-items' | 'GET /api/work-items/:key'> = {
  'GET /api/work-items': (store) => ({ workItems: byNewestUpdate(store.workItems) }),
  'GET /api/work-items/:key': (store, { params }) => detailsOf(store, sampleItemOf(store, params.key)),
}
