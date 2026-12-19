import type { ArtifactsConfig } from '../config.ts'
import { attachmentContentTypes, attachmentMaxBytes, mintToken } from './uploads.ts'

export type StoredFile = { contentType: string; size: number }

export type ArtifactsClient = {
  /** What the Worker holds at a public URL, or null when it holds nothing there. */
  stat(url: string): Promise<StoredFile | null>
  /** Uploads a file from the manager itself; returns its public URL. */
  upload(key: string, body: Uint8Array, contentType: string): Promise<string>
}

export function httpArtifactsClient(artifacts: ArtifactsConfig): ArtifactsClient {
  return {
    async stat(url) {
      const response = await fetch(url, { method: 'HEAD' })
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
  }
}
