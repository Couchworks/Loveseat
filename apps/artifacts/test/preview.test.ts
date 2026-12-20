import { expect, it } from 'vitest'
import { put, request, tokenFor } from './helpers.ts'

async function publish(files: Record<string, [string, string]>) {
  const token = await tokenFor({
    key: 'previews/web/loveseat-web-1/',
    prefix: true,
    contentTypes: ['text/html', 'text/javascript'],
  })
  for (const [path, [contentType, body]] of Object.entries(files)) {
    expect((await put(`previews/web/loveseat-web-1/${path}`, token, body, contentType)).status).toBe(201)
  }
}

it('serves a preview by its hostname, falling back to index.html for SPA routes', async () => {
  await publish({
    'index.html': ['text/html', '<h1>Home</h1>'],
    'assets/index-4f1c2b9a.js': ['text/javascript', 'console.log(1)'],
  })
  const host = 'https://loveseat-web-1--web-preview.tnrd.net'

  const home = await request(`${host}/`)
  expect(await home.text()).toBe('<h1>Home</h1>')
  expect(home.headers.get('content-type')).toBe('text/html')
  expect(home.headers.get('cache-control')).toBe('public, max-age=30, must-revalidate')
  expect(home.headers.get('x-robots-tag')).toBe('noindex')

  const route = await request(`${host}/settings/profile`)
  expect(route.status).toBe(200)
  expect(await route.text()).toBe('<h1>Home</h1>')

  const asset = await request(`${host}/assets/index-4f1c2b9a.js`)
  expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
  expect((await request(`${host}/assets/missing.js`)).status).toBe(404)
  expect((await request('https://other-branch--web-preview.tnrd.net/')).status).toBe(404)
})

it('keeps preview hosts and the artifacts host apart on the -preview.tnrd.net suffix', async () => {
  await publish({ 'index.html': ['text/html', '<h1>Home</h1>'] })

  expect(await (await request('https://artifacts.tnrd.net/')).text()).toBe('Loveseat artifacts.\n')
  expect((await request('https://artifacts.tnrd.net/index.html')).status).toBe(404)
  expect((await request('https://web-preview.tnrd.net/')).status).toBe(404)
  expect((await request('https://loveseat-web-1--web.preview.tnrd.net/index.html')).status).toBe(404)
  expect((await request('https://loveseat-web-1--web-preview.tnrd.net/')).status).toBe(200)
})
