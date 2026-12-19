import type { Vendor } from '@sofa-lite/shared'
import { Hono } from 'hono'
import type { Config } from '../config.ts'
import type { Forwards } from './forwards.ts'

const upstreams: Record<string, Vendor> = { anthropic: 'claude', openai: 'codex' }

// Only the model APIs each CLI calls pass: a token that leaks can't reach the vendor's files, batches or admin APIs.
const allowedPaths: Record<Vendor, RegExp> = {
  claude: /^\/v1\/(messages|messages\/count_tokens|models)(\/[\w.:-]+)?$/,
  codex: /^\/v1\/(responses|responses\/compact|models)(\/[\w.:-]+)?$/,
}

const droppedRequestHeaders = ['host', 'authorization', 'x-api-key', 'content-length', 'connection', 'accept-encoding']
// fetch has already decoded the body, so its length and encoding no longer hold.
const droppedResponseHeaders = ['content-encoding', 'content-length', 'transfer-encoding', 'connection']

const tokenOf = (headers: Headers) =>
  headers.get('x-api-key') ?? headers.get('authorization')?.replace(/^Bearer /i, '') ?? ''

/** Passes a Run's model requests on to its vendor, swapping the Run's forwarder token for the Runner's API key. */
export function forwardRoutes(config: Config, forwards: Forwards) {
  const routes = new Hono()

  routes.all('/:upstream/*', async (c) => {
    const upstream = c.req.param('upstream')
    const vendor = upstreams[upstream]
    if (!vendor) return c.json({ error: 'not found' }, 404)
    const path = c.req.path.slice(`/forward/${upstream}`.length)
    if (!allowedPaths[vendor].test(path)) return c.json({ error: 'The forwarder passes only model requests.' }, 404)
    const apiKey = forwards.keyOf(tokenOf(c.req.raw.headers), vendor)
    if (!apiKey) return c.json({ error: 'No Run of this vendor holds that token.' }, 401)

    const headers = new Headers(c.req.raw.headers)
    for (const name of droppedRequestHeaders) headers.delete(name)
    if (vendor === 'claude') headers.set('x-api-key', apiKey)
    else headers.set('authorization', `Bearer ${apiKey}`)
    const hasBody = c.req.method !== 'GET' && c.req.method !== 'HEAD'
    const answer = await fetch(`${config.forwardTo[vendor]}${path}${new URL(c.req.url).search}`, {
      method: c.req.method,
      headers,
      body: hasBody ? c.req.raw.body : undefined,
      duplex: 'half',
      signal: c.req.raw.signal,
    } as RequestInit)
    const answerHeaders = new Headers(answer.headers)
    for (const name of droppedResponseHeaders) answerHeaders.delete(name)
    return new Response(answer.body, { status: answer.status, headers: answerHeaders })
  })

  return routes
}
