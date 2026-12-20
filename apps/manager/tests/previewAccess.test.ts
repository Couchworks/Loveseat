import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

type Headers = Record<string, string>
type Route = { request(): { headers(): Headers }; continue(options: { headers: Headers }): Promise<void> }
type Matcher = (url: URL) => boolean
type Handler = (route: Route) => Promise<void>

const dir = mkdtempSync(join(tmpdir(), 'loveseat-preview-access-'))

afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(dir, { recursive: true, force: true })
})

it('loads the way Playwright MCP loads init pages and sends the Access token to preview hosts only', async () => {
  const file = join(dir, 'preview-access.json')
  writeFileSync(
    file,
    JSON.stringify({ hostSuffix: '-preview.example.test', clientId: 'id-123', clientSecret: 'secret-456' }),
  )
  vi.stubEnv('LOVESEAT_PREVIEW_ACCESS_FILE', file)

  // Mirrors Playwright MCP 0.0.86, which calls require(initPage).default({ page }).
  const { default: init } = createRequire(import.meta.url)('../../../worker/previewAccess.cjs')
  expect(init).toBeTypeOf('function')

  let matcher: Matcher = () => false
  let handler: Handler = async () => {}
  const page = {
    route: async (m: Matcher, h: Handler) => {
      matcher = m
      handler = h
    },
  }
  await init({ page })

  expect(matcher(new URL('https://love-5--love-preview.example.test/'))).toBe(true)
  expect(matcher(new URL('https://cdn.example.org/x.js'))).toBe(false)
  expect(matcher(new URL('https://love-5--love-preview.example.test.evil.test/'))).toBe(false)

  let sent: Headers = {}
  await handler({
    request: () => ({ headers: () => ({ accept: 'text/html', cookie: 'a=1' }) }),
    continue: async ({ headers }) => {
      sent = headers
    },
  })
  expect(sent).toEqual({
    accept: 'text/html',
    cookie: 'a=1',
    'cf-access-client-id': 'id-123',
    'cf-access-client-secret': 'secret-456',
  })
})
