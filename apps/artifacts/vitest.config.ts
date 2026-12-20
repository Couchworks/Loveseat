import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: { bindings: { ARTIFACTS_SIGNING_SECRET: 'test-secret', PREVIEW_HOST_SUFFIX: '-preview.tnrd.net' } },
    }),
  ],
  test: { name: 'artifacts' },
})
