import { objectResponse } from './objectResponse.ts'
import { parseRange } from './range.ts'

// `media-src` lets a video opened on its own play; `sandbox` keeps an uploaded file from running anything.
const runFileHeaders = {
  'accept-ranges': 'bytes',
  'content-security-policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
}

function matchesEtag(ifNoneMatch: string | null, etag: string) {
  if (!ifNoneMatch) return false
  return ifNoneMatch.split(',').some((tag) => {
    const trimmed = tag.trim()
    return trimmed === '*' || trimmed.replace(/^W\//, '') === etag
  })
}

/** Serves a Run file, honouring one `Range` and `If-None-Match`. Run files never change, so `If-Range` is ignored. */
export async function serveObject(env: Env, key: string, request: Request, cacheHeaders: Record<string, string>) {
  const stat = await env.ARTIFACTS.head(key)
  if (!stat) return new Response('Not found.', { status: 404, headers: { 'cache-control': 'no-store' } })
  const headers = { ...cacheHeaders, ...runFileHeaders }
  if (request.method === 'HEAD') return objectResponse(stat, 'HEAD', headers)
  if (matchesEtag(request.headers.get('if-none-match'), stat.httpEtag))
    return new Response(null, { status: 304, headers: { ...headers, etag: stat.httpEtag } })

  const range = parseRange(request.headers.get('range'), stat.size)
  if (range === 'unsatisfiable')
    return new Response('Range not satisfiable.', {
      status: 416,
      headers: { ...headers, 'content-range': `bytes */${stat.size}` },
    })

  const object = await env.ARTIFACTS.get(key, range ? { range } : undefined)
  if (!object) return new Response('Not found.', { status: 404, headers: { 'cache-control': 'no-store' } })
  if (!range) return objectResponse(object, 'GET', headers)
  const contentRange = `bytes ${range.offset}-${range.offset + range.length - 1}/${stat.size}`
  return objectResponse(
    object,
    'GET',
    { ...headers, 'content-range': contentRange },
    { status: 206, contentLength: range.length },
  )
}
