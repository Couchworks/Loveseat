import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: ['apps/manager', 'apps/artifacts', 'apps/web', 'packages/shared'],
  },
})
