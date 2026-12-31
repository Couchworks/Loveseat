import type { ArtifactsConfig } from '../config.ts'
import {
  attachmentContentTypes,
  attachmentMaxBytes,
  isPrivateAttachmentUrl,
  mintReadToken,
  mintToken,
} from './uploads.ts'

export type StoredFile = { contentType: string; size: number }

export type ReadOptions = { headers?: Record<string, string>; signal?: AbortSignal }

export type ArtifactsClient = {
  /** What the Worker holds at an attachment's URL, or null when it holds nothing there. */
  stat(url: string): Promise<StoredFile | null>
  /** Uploads a file from the manager itself; returns its public URL. */
  upload(key: string, body: Uint8Array, contentType: string): Promise<string>
  /** The Worker's answer for a private file, `Range` and the like passed on in `headers`. */
  readPrivate(key: string, options?: ReadOptions): Promise<Response>
}

export function httpArtifactsClient(artifacts: ArtifactsConfig): ArtifactsClient {
  const readHeaders = async (key: string) => ({ authorization: `Bearer ${await mintReadToken(artifacts, key)}` })

  return {
    async stat(url) {
      const headers = isPrivateAttachmentUrl(url) ? await readHeaders(new URL(url).pathname.slice(1)) : undefined
      const response = await fetch(url, { method: 'HEAD', headers })
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`The artifacts Worker answered ${response.status} for ${url}.`)
      return {
        contentType: response.headers.get('content-type') ?? 'application/octet-stream',
        size: Number(response.headers.get('content-length') ?? 0),
      }
    },

    async upload(key, body, contentType) {
      const types = attachmentContentTypes.includes(contentType) ? [contentType] : []
      const token = await mintToken(artifacts, {
        key,
        prefix: false,
        maxBytes: attachmentMaxBytes,
        contentTypes: types,
      })
      const response = await fetch(`${artifacts.url}/upload/${key}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
        body,
      })
      if (!response.ok)
        throw new Error(`The artifacts Worker refused ${key}: ${response.status} ${await response.text()}`)
      return `${artifacts.url}/${key}`
    },

    // `artifacts.url`, not `workerUrl`: the latter is how containers reach the Worker, which the host may not resolve.
    async readPrivate(key, { headers = {}, signal } = {}) {
      return fetch(`${artifacts.url}/${key}`, { headers: { ...headers, ...(await readHeaders(key)) }, signal })
    },
  }
}
