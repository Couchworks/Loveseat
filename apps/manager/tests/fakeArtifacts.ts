import type { ArtifactsClient, StoredFile } from '../src/artifacts/client.ts'

type FakeFile = StoredFile & { body?: Uint8Array }

/** The artifacts Worker in memory: `files` holds what was uploaded, by the URL Loveseat keeps for it. */
export function fakeArtifacts(publicUrl = 'https://artifacts.test') {
  const files = new Map<string, FakeFile>()
  const client: ArtifactsClient = {
    stat: async (url) => {
      const file = files.get(url)
      return file ? { contentType: file.contentType, size: file.size } : null
    },
    upload: async (key, body, contentType) => {
      const url = `${publicUrl}/${key}`
      files.set(url, { contentType, size: body.length, body })
      return url
    },
    readPrivate: async (key, { headers = {} } = {}) => {
      const file = files.get(`${publicUrl}/${key}`)
      if (!key.startsWith('private/') || !file) return new Response('not found', { status: 404 })
      const body = file.body ?? new Uint8Array(file.size)
      const range = headers.range?.match(/^bytes=(\d+)-(\d+)$/)
      const common = { 'content-type': file.contentType, 'accept-ranges': 'bytes', etag: '"fake"' }
      if (!range) return new Response(body, { headers: { ...common, 'content-length': String(body.length) } })
      const [start, end] = [Number(range[1]), Math.min(Number(range[2]), body.length - 1)]
      return new Response(body.slice(start, end + 1), {
        status: 206,
        headers: {
          ...common,
          'content-length': String(end - start + 1),
          'content-range': `bytes ${start}-${end}/${body.length}`,
        },
      })
    },
  }
  return { client, files }
}

export const artifactsEnv = {
  ARTIFACTS_URL: 'https://artifacts.test',
  ARTIFACTS_SIGNING_SECRET: 'test-signing-secret',
  PREVIEW_HOST_SUFFIX: '.preview.test',
}
