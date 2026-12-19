import { queryOptions } from '@tanstack/react-query'
import { api } from './api'

export const githubQuery = queryOptions({
  queryKey: ['github'],
  queryFn: () => api('GET /api/github'),
})

export const projectsQuery = queryOptions({
  queryKey: ['projects'],
  queryFn: () => api('GET /api/projects'),
})

export const projectQuery = (key: string) =>
  queryOptions({
    queryKey: ['projects', key],
    queryFn: () => api('GET /api/projects/:key', { params: { key } }),
  })
