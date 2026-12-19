import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { serveStatic } from '@hono/node-server/serve-static'
import type { Hono } from 'hono'

// In dev there is no build; Vite serves the SPA and proxies /api and /auth here.
export function serveWeb(app: Hono, webDist: string) {
  const index = join(webDist, 'index.html')
  if (!existsSync(index)) return
  app.use('/*', serveStatic({ root: relative(process.cwd(), webDist) }))
  app.get('*', async (c) => c.html(await readFile(index, 'utf8')))
}
