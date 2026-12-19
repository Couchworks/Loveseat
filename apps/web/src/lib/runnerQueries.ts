import { queryOptions } from '@tanstack/react-query'
import { api } from './api'

export const runnersQuery = queryOptions({
  queryKey: ['runners'],
  queryFn: () => api('GET /api/runners'),
})
