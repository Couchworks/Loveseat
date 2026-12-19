import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: { bindings: { ARTIFACTS_SIGNING_SECRET: 'test-secret', PREVIEW_DOMAIN: 'preview.test' } },
    }),
  ],
  test: { name: 'artifacts' },
})
