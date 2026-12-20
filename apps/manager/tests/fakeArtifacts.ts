import type { ArtifactsClient, StoredFile } from '../src/artifacts/client.ts'

/** The artifacts Worker in memory: `files` holds what was uploaded, by public URL. */
export function fakeArtifacts(publicUrl = 'https://artifacts.test') {
  const files = new Map<string, StoredFile>()
  const client: ArtifactsClient = {
    stat: async (url) => files.get(url) ?? null,
    upload: async (key, body, contentType) => {
      const url = `${publicUrl}/${key}`
      files.set(url, { contentType, size: body.length })
      return url
    },
  }
  return { client, files }
}

export const artifactsEnv = {
  ARTIFACTS_URL: 'https://artifacts.test',
  ARTIFACTS_SIGNING_SECRET: 'test-signing-secret',
  PREVIEW_HOST_SUFFIX: '.preview.test',
}
