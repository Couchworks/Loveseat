import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import type { AuthEnv } from '../auth/requireUser.ts'
import type { Db } from '../db/index.ts'
import { attachments } from '../db/schema.ts'
import { idParam } from '../validation.ts'
import type { ArtifactsClient } from './client.ts'
import { attachmentContentTypes, attachmentKey, isPrivateAttachmentUrl } from './uploads.ts'

const forwardedRequest = ['range', 'if-range', 'if-none-match']
const forwardedResponse = ['content-length', 'content-range', 'accept-ranges', 'etag']
const passedStatuses = [200, 206, 304, 416]

// Served from the app's own origin, so a file must never run script here: `sandbox` and `nosniff` see to that.
const fileHeaders = {
  'cache-control': 'private, max-age=300',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
  'cross-origin-resource-policy': 'same-origin',
}

/** Private attachments, read from the Worker with a fresh read token for signed-in Users only. */
export function attachmentRoutes(db: Db, artifacts: ArtifactsClient | null) {
  const routes = new Hono<AuthEnv>()
  const notFound = { error: 'not found' } as const

  routes.get('/:id/content', async (c) => {
    const id = idParam(c.req.param('id')) ?? 0
    const row = db.select().from(attachments).where(eq(attachments.id, id)).get()
    if (!row || !artifacts || !isPrivateAttachmentUrl(row.url)) return c.json(notFound, 404)

    // From the row, never the stored URL, so a stored host can't redirect the fetch.
    const key = attachmentKey(row.runId, row.name, true)
    const headers = Object.fromEntries(
      forwardedRequest.flatMap((name) => {
        const value = c.req.header(name)
        return value ? [[name, value]] : []
      }),
    )
    const upstream = await artifacts.readPrivate(key, { headers, signal: c.req.raw.signal })
    if (upstream.status === 404) return c.json(notFound, 404)
    if (!passedStatuses.includes(upstream.status)) {
      console.error(`The artifacts Worker answered ${upstream.status} for ${key}: check ARTIFACTS_SIGNING_SECRET.`)
      await upstream.body?.cancel()
      return c.json({ error: 'The artifacts Worker refused this file.' }, 502)
    }

    const known = attachmentContentTypes.includes(row.contentType)
    const response = new Headers(fileHeaders)
    response.set('content-type', known ? row.contentType : 'application/octet-stream')
    response.set(
      'content-disposition',
      `${known ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(row.name)}`,
    )
    for (const name of forwardedResponse) {
      const value = upstream.headers.get(name)
      if (value) response.set(name, value)
    }
    return new Response(upstream.status === 304 ? null : upstream.body, { status: upstream.status, headers: response })
  })

  return routes
}
