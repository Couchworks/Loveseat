import { objectResponse } from './objectResponse.ts'

// A Run's files never change once written, so browsers and GitHub's image proxy may keep them for good.
const immutable = 'public, max-age=31536000, immutable'

export async function serveRunFile(env: Env, key: string, method: string) {
  const object = method === 'HEAD' ? await env.ARTIFACTS.head(key) : await env.ARTIFACTS.get(key)
  if (!object) return new Response('Not found.', { status: 404 })
  return objectResponse(object, method, {
    'cache-control': immutable,
    'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
  })
}
