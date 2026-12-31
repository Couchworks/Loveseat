// Shared by the manager, which mints upload and read tokens, and the artifacts Worker, which checks them. Web
// Crypto only, so it runs on Node and on Workers alike.

/** What an upload token lets its holder PUT: one key, or any key under a prefix ending in `/`. */
export type UploadGrant = {
  key: string
  prefix: boolean
  /** Seconds since the epoch. */
  expiresAt: number
  maxBytes: number
  contentTypes: string[]
}

const encoder = new TextEncoder()

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')

function fromBase64url(text: string) {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

const hmacKey = (secret: string) =>
  crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

type TokenKind = 'upload' | 'read'

// Read tokens sign `read:<payload>` and upload tokens the bare payload, so although both kinds share one secret,
// neither's signature verifies as the other. A base64url payload never holds `:`.
const signedText = (kind: TokenKind, payload: string) => encoder.encode(kind === 'read' ? `read:${payload}` : payload)

async function signToken(secret: string, kind: TokenKind, grant: UploadGrant | ReadGrant) {
  const payload = base64url(encoder.encode(JSON.stringify(grant)))
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), signedText(kind, payload))
  return `${payload}.${base64url(new Uint8Array(signature))}`
}

async function verifyToken(secret: string, kind: TokenKind, token: string): Promise<Record<string, unknown> | null> {
  const [payload, signature, ...rest] = token.split('.')
  if (!payload || !signature || rest.length > 0) return null
  try {
    const good = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(secret),
      fromBase64url(signature),
      signedText(kind, payload),
    )
    if (!good) return null
    const grant: unknown = JSON.parse(new TextDecoder().decode(fromBase64url(payload)))
    return typeof grant === 'object' && grant !== null ? (grant as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export const signUploadToken = (secret: string, grant: UploadGrant) => signToken(secret, 'upload', grant)

/** The grant a token carries when its signature is good, whatever its expiry; null otherwise. */
export async function verifyUploadToken(secret: string, token: string): Promise<UploadGrant | null> {
  const grant = await verifyToken(secret, 'upload', token)
  if (!grant || (grant.purpose !== undefined && grant.purpose !== 'upload')) return null
  return grant as UploadGrant
}

/** What a read token lets its holder GET: exactly one key, for a few minutes. */
export type ReadGrant = {
  purpose: 'read'
  key: string
  /** Seconds since the epoch. */
  expiresAt: number
}

export const signReadToken = (secret: string, grant: ReadGrant) => signToken(secret, 'read', grant)

/** The grant a read token carries when its signature is good, whatever its expiry; null otherwise. */
export async function verifyReadToken(secret: string, token: string): Promise<ReadGrant | null> {
  const grant = await verifyToken(secret, 'read', token)
  return grant?.purpose === 'read' ? (grant as ReadGrant) : null
}

/** Why the read grant does not allow reading the key, or null when it does. */
export function readProblem(grant: ReadGrant, key: string, now: number): string | null {
  if (grant.expiresAt < now) return 'The token has expired.'
  if (grant.key !== key) return `The token does not cover ${key}.`
  return null
}

export type Upload = { key: string; contentType: string; size: number | null; now: number }

export type UploadProblem = { status: 403 | 411 | 413; message: string }

/** Why the grant does not allow the upload, with the HTTP status to answer, or null when it does. */
export function uploadProblem(grant: UploadGrant, { key, contentType, size, now }: Upload): UploadProblem | null {
  const refused = (message: string): UploadProblem => ({ status: 403, message })
  if (grant.expiresAt < now) return refused('The token has expired.')
  if (!isSafeKey(key)) return refused('That key is not allowed.')
  const inScope = grant.prefix ? key.startsWith(grant.key) && key.length > grant.key.length : key === grant.key
  if (!inScope) return refused(`The token does not cover ${key}.`)
  const type = mediaType(contentType)
  if (!grant.contentTypes.includes(type)) return refused(`The token does not allow ${type || 'no content type'}.`)
  if (size === null) return { status: 411, message: 'Send a Content-Length.' }
  if (size > grant.maxBytes) return { status: 413, message: `The file is over ${grant.maxBytes} bytes.` }
  return null
}

export const mediaType = (contentType: string) => contentType.split(';')[0].trim().toLowerCase()

export const isSafeKey = (key: string) =>
  /^[\w.-]+(\/[\w.@~+-]+)*$/.test(key) && !key.split('/').some((part) => part === '.' || part === '..')

/** A branch as one DNS label part: `loveseat/WEB-1` → `loveseat-web-1`. Never holds `--`, which splits it from the project. */
export const previewSlug = (branch: string) =>
  branch
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const previewProject = (projectKey: string) => projectKey.toLowerCase()

export const previewPrefix = (projectKey: string, branch: string) =>
  `previews/${previewProject(projectKey)}/${previewSlug(branch)}/`

export const previewHost = (projectKey: string, branch: string, previewHostSuffix: string) =>
  `${previewSlug(branch)}--${previewProject(projectKey)}${previewHostSuffix}`

const hostname = (host: string) => host.toLowerCase().replace(/:\d+$/, '')

/** Whether the host is on the preview suffix; such a host is a preview's or nothing, never the artifacts host. */
export const isPreviewHost = (host: string, previewHostSuffix: string) =>
  hostname(host).endsWith(previewHostSuffix.toLowerCase())

/** The R2 prefix a preview hostname maps to, or null when the host is not a preview's. */
export function previewPrefixOfHost(host: string, previewHostSuffix: string) {
  if (!isPreviewHost(host, previewHostSuffix)) return null
  const name = hostname(host).slice(0, -previewHostSuffix.length)
  const match = name.match(/^([a-z0-9]+(?:-[a-z0-9]+)*)--([a-z0-9]+)$/)
  return match ? `previews/${match[2]}/${match[1]}/` : null
}
