import { isRunActive } from '@sofa-lite/shared'
import { queryOptions } from '@tanstack/react-query'
import { api } from './api'

const whileRunning = 3000

export const workItemsQuery = queryOptions({
  queryKey: ['work-items'],
  queryFn: () => api('GET /api/work-items'),
  refetchInterval: (query) =>
    query.state.data?.workItems.some((item) => item.status === 'running') ? whileRunning : false,
})

export const projectWorkItemsQuery = (key: string) =>
  queryOptions({
    queryKey: ['work-items', 'project', key],
    queryFn: () => api('GET /api/projects/:key/work-items', { params: { key } }),
  })

export const workItemQuery = (key: string) =>
  queryOptions({
    queryKey: ['work-items', key],
    queryFn: () => api('GET /api/work-items/:key', { params: { key } }),
    refetchInterval: (query) => {
      const data = query.state.data
      return data && (data.workItem.status === 'running' || data.runs.some((run) => isRunActive(run.status)))
        ? whileRunning
        : false
    },
  })

export const questionsQuery = queryOptions({
  queryKey: ['questions'],
  queryFn: () => api('GET /api/questions'),
  refetchInterval: 10_000,
})

export const inboxQuery = queryOptions({
  queryKey: ['inbox'],
  queryFn: () => api('GET /api/inbox'),
  refetchInterval: 5_000,
})
