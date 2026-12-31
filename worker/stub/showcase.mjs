import { execFileSync } from 'node:child_process'
import { showsCaptures } from './play.mjs'

const here = new URL('.', import.meta.url).pathname
const textOf = (answer) => answer.content.map((part) => part.text).join('\n')
const fieldOf = (text, name) => text.match(new RegExp(`\\*\\*${name}:\\*\\* (\\S+)`))?.[1] ?? null
// A private Project's files are served at a private URL instead of a public one.
const servedAt = (text) => text.match(/\*\*(?:Public|Private) URL:\*\* (\S+)/)?.[1] ?? null
// Children write to stderr only: stdout carries the transcript.
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 2, 2] })

async function upload(call, name, contentType, file) {
  const answer = textOf(await call('attachment_upload_url', { name, contentType }))
  const body = `@${here}${file}`
  run('curl', [
    '-fsS',
    '-X',
    'PUT',
    '-H',
    `content-type: ${contentType}`,
    '--data-binary',
    body,
    fieldOf(answer, 'Upload URL'),
  ])
  return servedAt(answer)
}

/**
 * Uploads two screenshots of the fixture and, with LOVESEAT_STUB_PREVIEW=1, the stub's site as the Preview. For a
 * captures Project it uploads one screenshot and one video instead, and no Preview.
 */
export async function showcase(call, workItem, env) {
  if (showsCaptures(workItem)) {
    const screenshot = await upload(call, 'check-1.png', 'image/png', 'screenshot.png')
    const video = await upload(call, 'check-1.mp4', 'video/mp4', 'capture.mp4')
    return { screenshots: [screenshot], videos: [video], captures: true }
  }
  const screenshots = []
  for (const name of ['check-1.png', 'check-2.png'])
    screenshots.push(await upload(call, name, 'image/png', 'screenshot.png'))
  let preview = fieldOf(workItem, 'Preview')
  if (!preview && env.LOVESEAT_STUB_PREVIEW === '1') {
    const answer = textOf(await call('preview_upload', { dir: `${here}site` }))
    const [, dir, url, token] = answer.match(/loveseat-upload '([^']+)' '([^']+)' '([^']+)'/)
    run('loveseat-upload', [dir, url, token])
    preview = fieldOf(answer, 'Preview')
  }
  return { screenshots, preview }
}
