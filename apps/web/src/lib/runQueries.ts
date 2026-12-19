import { isRunActive } from '@sofa-lite/shared'
import { queryOptions } from '@tanstack/react-query'
import { api } from './api'

export const runsQuery = queryOptions({
  queryKey: ['runs'],
  queryFn: () => api('GET /api/runs'),
  refetchInterval: (query) => (query.state.data?.runs.some((run) => isRunActive(run.status)) ? 3000 : false),
})

export const runQuery = (id: number) =>
  queryOptions({
    queryKey: ['runs', id],
    queryFn: () => api('GET /api/runs/:id', { params: { id } }),
  })
