import type { MeResponse } from '@sofa-lite/shared'
import { queryOptions } from '@tanstack/react-query'
import { ApiError, api } from './api'

export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: async (): Promise<MeResponse | null> => {
    try {
      return await api('GET /api/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  staleTime: 60_000,
})

export const configQuery = queryOptions({
  queryKey: ['config'],
  queryFn: () => api('GET /api/config'),
  staleTime: Infinity,
})
