import type { SampleHandlers } from '../types'

export const sessionHandlers: Pick<
  SampleHandlers,
  'GET /api/me' | 'GET /api/config' | 'GET /api/github' | 'POST /api/github/refresh'
> = {
  'GET /api/me': (store) => ({ user: store.user }),
  'GET /api/config': (store) => store.config,
  'GET /api/github': (store) => store.github,
  'POST /api/github/refresh': (store) => store.github,
}
