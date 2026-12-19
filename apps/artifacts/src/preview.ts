import { objectResponse } from './objectResponse.ts'

const hasExtension = (path: string) => /\.[a-z0-9]+$/i.test(path)

// Bundlers name built assets after their content (`index-4f1c2b9a.js`), so those may be cached for good.
const isHashed = (path: string) => /[.-][a-z0-9_-]{8,}\.[a-z0-9]+$/i.test(path) && !path.endsWith('.html')

function cacheControlOf(key: string) {
  if (key.endsWith('.html')) return 'public, max-age=30, must-revalidate'
  return isHashed(key) ? 'public, max-age=31536000, immutable' : 'public, max-age=300'
}

/** The keys to try for a path, in order: the file, a folder's index, then the site's index for SPA routes. */
function candidatesOf(prefix: string, pathname: string) {
  let path
  try {
    path = decodeURIComponent(pathname).replace(/^\/+/, '')
  } catch {
    return []
  }
  if (path.split('/').some((part) => part === '..')) return []
  if (path === '' || path.endsWith('/')) return [`${prefix}${path}index.html`, `${prefix}index.html`]
  if (hasExtension(path)) return [`${prefix}${path}`]
  return [`${prefix}${path}`, `${prefix}${path}/index.html`, `${prefix}${path}.html`, `${prefix}index.html`]
}

export async function servePreview(env: Env, prefix: string, pathname: string, method: string) {
  for (const key of candidatesOf(prefix, pathname)) {
    const object = method === 'HEAD' ? await env.ARTIFACTS.head(key) : await env.ARTIFACTS.get(key)
    if (object)
      return objectResponse(object, method, { 'cache-control': cacheControlOf(key), 'x-robots-tag': 'noindex' })
  }
  return new Response('Not found in this preview.', {
    status: 404,
    headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  })
}
