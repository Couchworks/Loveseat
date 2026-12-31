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
    // Listing a volume of several GB takes minutes, so the refresh answers at once and the page polls.
    refetchInterval: (query) => (query.state.data?.project.files?.listing ? 3000 : false),
  })

// The manager reads the repository's Personas from GitHub each time.
export const projectPersonasQuery = (key: string) =>
  queryOptions({
    queryKey: ['projects', key, 'personas'],
    queryFn: () => api('GET /api/projects/:key/personas', { params: { key } }),
    refetchOnWindowFocus: false,
  })

// The manager reads the repository's skills from GitHub each time.
export const projectSkillsQuery = (key: string) =>
  queryOptions({
    queryKey: ['projects', key, 'skills'],
    queryFn: () => api('GET /api/projects/:key/skills', { params: { key } }),
    refetchOnWindowFocus: false,
  })

// Reads every installation and repo from GitHub, so only the New Project form asks for it.
export const githubReposQuery = queryOptions({
  queryKey: ['github', 'refresh'],
  queryFn: () => api('POST /api/github/refresh'),
  retry: false,
  refetchOnWindowFocus: false,
})
