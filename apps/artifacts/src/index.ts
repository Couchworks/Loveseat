import { isPreviewHost, previewPrefixOfHost } from '@loveseat/shared/artifacts'
import { servePreview } from './preview.ts'
import { servePrivateFile } from './private.ts'
import { serveRunFile } from './runs.ts'
import { upload } from './upload.ts'

const notFound = () => new Response('Not found.', { status: 404 })

function safeDecode(path: string) {
  try {
    return decodeURIComponent(path)
  } catch {
    return null
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const host = request.headers.get('host') ?? url.host
    const reading = request.method === 'GET' || request.method === 'HEAD'
    if (isPreviewHost(host, env.PREVIEW_HOST_SUFFIX)) {
      const previewPrefix = previewPrefixOfHost(host, env.PREVIEW_HOST_SUFFIX)
      return previewPrefix && reading ? servePreview(env, previewPrefix, url.pathname, request.method) : notFound()
    }

    const path = safeDecode(url.pathname)
    if (path === null) return new Response('Bad path.', { status: 400 })
    if (request.method === 'PUT' && path.startsWith('/upload/'))
      return upload(request, env, path.slice('/upload/'.length))
    if (reading && path.startsWith('/runs/')) return serveRunFile(env, path.slice(1), request)
    if (reading && path.startsWith('/private/')) return servePrivateFile(request, env, path.slice(1))
    if (reading && path === '/') return new Response('Loveseat artifacts.\n')
    return notFound()
  },
} satisfies ExportedHandler<Env>
