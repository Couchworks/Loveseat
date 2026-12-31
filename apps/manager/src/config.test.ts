import { expect, it } from 'vitest'
import { loadConfig } from './config.ts'

it('refuses DEV_LOGIN in production', () => {
  expect(() =>
    loadConfig({ NODE_ENV: 'production', DEV_LOGIN: '1', GITHUB_CLIENT_ID: 'a', GITHUB_CLIENT_SECRET: 'b' }),
  ).toThrow(/DEV_LOGIN/)
})

it('reads WORKER_MEMORY as bytes, with no limit by default', () => {
  expect(loadConfig({}).workerMemory).toBeNull()
  expect(loadConfig({ WORKER_MEMORY: '512m' }).workerMemory).toBe(512 * 1024 ** 2)
  expect(loadConfig({ WORKER_MEMORY: '4G' }).workerMemory).toBe(4 * 1024 ** 3)
  expect(() => loadConfig({ WORKER_MEMORY: '4096' })).toThrow(/WORKER_MEMORY/)
})
