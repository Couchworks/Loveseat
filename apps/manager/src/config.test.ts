import { expect, it } from 'vitest'
import { loadConfig } from './config.ts'

it('refuses DEV_LOGIN in production', () => {
  expect(() =>
    loadConfig({ NODE_ENV: 'production', DEV_LOGIN: '1', GITHUB_CLIENT_ID: 'a', GITHUB_CLIENT_SECRET: 'b' }),
  ).toThrow(/DEV_LOGIN/)
})
