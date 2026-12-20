import { previewHost, previewPrefix, signUploadToken, type UploadGrant } from '@sofa-lite/shared'
import type { ArtifactsConfig } from '../config.ts'

const tokenLifetimeSeconds = 60 * 60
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

export const attachmentKey = (runId: number, name: string) => `runs/${runId}/${name}`

export const attachmentUrl = (artifacts: ArtifactsConfig, runId: number, name: string) =>
  `${artifacts.url}/${attachmentKey(runId, name)}`

/** Why a name can't be an attachment's: it must be one plain file name. */
export function attachmentNameProblem(name: string) {
  return /^[\w-][\w.-]{0,99}$/.test(name)
    ? null
    : 'Use a plain file name such as `check-1.png`: letters, digits, `.`, `-`, `_`.'
}

export async function mintToken(artifacts: ArtifactsConfig, grant: Omit<UploadGrant, 'expiresAt'>, now = Date.now()) {
  return signUploadToken(artifacts.signingSecret, { ...grant, expiresAt: expiry(now) })
}

/** A PUT URL for one attachment of a Run, as worker containers reach the Worker, and its public URL. */
export async function attachmentUpload(
  artifacts: ArtifactsConfig,
  runId: number,
  name: string,
  contentType: string,
  now = Date.now(),
) {
  const key = attachmentKey(runId, name)
  const token = await mintToken(
    artifacts,
    { key, prefix: false, maxBytes: attachmentMaxBytes, contentTypes: [contentType] },
    now,
  )
  return {
    uploadUrl: `${artifacts.workerUrl}/upload/${key}?token=${token}`,
    publicUrl: attachmentUrl(artifacts, runId, name),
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
