import { isRunActive } from '@loveseat/shared'
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { api } from './api'

// A refetch walks the loaded pages in order, each from the fresh previous page's cursor, so polling never leaves
// a gap or a duplicate at a page boundary.
export const runsQuery = infiniteQueryOptions({
  queryKey: ['runs', 'list'],
  queryFn: ({ pageParam }) => api('GET /api/runs', { query: { before: pageParam } }),
  initialPageParam: undefined as number | undefined,
  getNextPageParam: (page) => page.nextCursor,
  refetchInterval: (query) =>
    query.state.data?.pages.some((page) => page.runs.some((run) => isRunActive(run.status))) ? 3000 : false,
})

export const activeRunsQuery = queryOptions({
  queryKey: ['runs', 'active'],
  queryFn: () => api('GET /api/runs/active'),
  refetchInterval: (query) => (query.state.data?.runs.length ? 3000 : false),
})

export const runQuery = (id: number) =>
  queryOptions({
    queryKey: ['runs', id],
    queryFn: () => api('GET /api/runs/:id', { params: { id } }),
  })
