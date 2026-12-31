import { isSafeKey } from '@loveseat/shared/artifacts'
import { serveObject } from './serveObject.ts'

// A Run's files never change once written, so browsers and GitHub's image proxy may keep them for good.
const immutable = 'public, max-age=31536000, immutable'

export function serveRunFile(env: Env, key: string, request: Request) {
  if (!isSafeKey(key)) return new Response('Not found.', { status: 404 })
  return serveObject(env, key, request, { 'cache-control': immutable })
}
