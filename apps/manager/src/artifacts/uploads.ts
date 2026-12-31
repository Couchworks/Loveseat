import { previewHost, previewPrefix, signReadToken, signUploadToken, type UploadGrant } from '@loveseat/shared'
import type { ArtifactsConfig } from '../config.ts'

const tokenLifetimeSeconds = 60 * 60
const readTokenLifetimeSeconds = 5 * 60
const megabytes = 1024 * 1024

export const attachmentMaxBytes = 20 * megabytes
export const previewFileMaxBytes = 25 * megabytes

// No HTML or SVG: attachments are served from the artifacts host, so they must not run script there.
export const attachmentContentTypes = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'video/webm',
  'video/mp4',
  'text/plain',
  'application/json',
  'application/pdf',
]

export const previewContentTypes = [
  'text/html',
  'text/css',
  'text/javascript',
  'application/json',
  'application/manifest+json',
  'text/plain',
  'application/xml',
  'image/svg+xml',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/x-icon',
  'font/woff',
  'font/woff2',
  'font/ttf',
  'application/wasm',
]

const expiry = (now: number) => Math.floor(now / 1000) + tokenLifetimeSeconds

export const attachmentKey = (runId: number, name: string, isPrivate = false) =>
  `${isPrivate ? 'private/' : ''}runs/${runId}/${name}`

/** Whether a stored attachment URL names a private file, which the Worker serves only with a read token. */
export function isPrivateAttachmentUrl(url: string) {
  try {
    return new URL(url).pathname.startsWith('/private/')
  } catch {
    return false
  }
}

/** Why a name can't be an attachment's: it must be one plain file name. */
export function attachmentNameProblem(name: string) {
  return /^[\w-][\w.-]{0,99}$/.test(name)
    ? null
    : 'Use a plain file name such as `check-1.png`: letters, digits, `.`, `-`, `_`.'
}

export async function mintToken(artifacts: ArtifactsConfig, grant: Omit<UploadGrant, 'expiresAt'>, now = Date.now()) {
  return signUploadToken(artifacts.signingSecret, { ...grant, expiresAt: expiry(now) })
}

/** A token that lets the manager read one private file for a few minutes. */
export async function mintReadToken(artifacts: ArtifactsConfig, key: string, now = Date.now()) {
  const expiresAt = Math.floor(now / 1000) + readTokenLifetimeSeconds
  return signReadToken(artifacts.signingSecret, { purpose: 'read', key, expiresAt })
}

/** A PUT URL for one attachment of a Run, as worker containers reach the Worker, and the URL Loveseat keeps for it. */
export async function attachmentUpload(
  artifacts: ArtifactsConfig,
  runId: number,
  name: string,
  contentType: string,
  isPrivate = false,
  now = Date.now(),
) {
  const key = attachmentKey(runId, name, isPrivate)
  const token = await mintToken(
    artifacts,
    { key, prefix: false, maxBytes: attachmentMaxBytes, contentTypes: [contentType] },
    now,
  )
  return {
    uploadUrl: `${artifacts.workerUrl}/upload/${key}?token=${token}`,
    url: `${artifacts.url}/${key}`,
  }
}

export function previewUrlOf(
  artifacts: ArtifactsConfig,
  previewHostSuffix: string,
  projectKey: string,
  branch: string,
) {
  const { protocol, port } = new URL(artifacts.url)
  return `${protocol}//${previewHost(projectKey, branch, previewHostSuffix)}${port ? `:${port}` : ''}/`
}

/** A token for every file of a branch's preview site, the URL to PUT them under, and where the site then answers. */
export async function previewUpload(
  artifacts: ArtifactsConfig & { previewHostSuffix: string },
  projectKey: string,
  branch: string,
  now = Date.now(),
) {
  const key = previewPrefix(projectKey, branch)
  const token = await mintToken(
    artifacts,
    { key, prefix: true, maxBytes: previewFileMaxBytes, contentTypes: previewContentTypes },
    now,
  )
  return {
    uploadUrl: `${artifacts.workerUrl}/upload/${key}`,
    token,
    previewUrl: previewUrlOf(artifacts, artifacts.previewHostSuffix, projectKey, branch),
  }
}

/** Matches the Worker's URLs in Markdown, only those under `path` when given. */
export const artifactUrlPattern = (artifactsUrl: string, path = '') =>
  new RegExp(`${artifactsUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/${path}[^\\s)\\]>"'<]+`, 'g')
