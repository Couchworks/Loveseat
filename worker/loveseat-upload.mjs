#!/usr/bin/env node
// Uploads a built static site to the artifacts Worker, with the token and URL preview_upload gave:
//   loveseat-upload <dir> <upload URL> <token>
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'

const types = {
  '.html': 'text/html',
  '.htm': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.map': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
}

const [dir, uploadUrl, token] = process.argv.slice(2)
if (!dir || !uploadUrl || !token) {
  console.error('Usage: loveseat-upload <dir> <upload URL> <token>')
  process.exit(2)
}

const filesOf = (folder) =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    return entry.isDirectory() ? filesOf(path) : entry.isFile() ? [path] : []
  })

let failed = 0
const files = filesOf(dir)
for (const file of files) {
  const name = relative(dir, file).split(sep).join('/')
  const contentType = types[extname(file).toLowerCase()]
  if (!contentType) {
    console.error(`skipped ${name}: no known content type`)
    continue
  }
  const target = `${uploadUrl.replace(/\/?$/, '/')}${name.split('/').map(encodeURIComponent).join('/')}`
  const response = await fetch(target, {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
    body: readFileSync(file),
  })
  if (!response.ok) {
    failed++
    console.error(`${name}: ${response.status} ${await response.text()}`)
  }
}
console.log(`Uploaded ${files.length - failed} of ${files.length} files.`)
process.exit(failed > 0 ? 1 : 0)
