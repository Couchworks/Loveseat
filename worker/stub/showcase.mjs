import { execFileSync } from 'node:child_process'

const here = new URL('.', import.meta.url).pathname
const textOf = (answer) => answer.content.map((part) => part.text).join('\n')
const fieldOf = (text, name) => text.match(new RegExp(`\\*\\*${name}:\\*\\* (\\S+)`))?.[1] ?? null
// Children write to stderr only: stdout carries the transcript.
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 2, 2] })

/** Uploads two screenshots of the fixture and, with LOVESEAT_STUB_PREVIEW=1, the stub's site as the Preview. */
export async function showcase(call, workItem, env) {
  const screenshots = []
  for (const name of ['check-1.png', 'check-2.png']) {
    const answer = textOf(await call('attachment_upload_url', { name, contentType: 'image/png' }))
    const png = `@${here}screenshot.png`
    run('curl', [
      '-fsS',
      '-X',
      'PUT',
      '-H',
      'content-type: image/png',
      '--data-binary',
      png,
      fieldOf(answer, 'Upload URL'),
    ])
    screenshots.push(fieldOf(answer, 'Public URL'))
  }
  let preview = fieldOf(workItem, 'Preview')
  if (!preview && env.LOVESEAT_STUB_PREVIEW === '1') {
    const answer = textOf(await call('preview_upload', { dir: `${here}site` }))
    const [, dir, url, token] = answer.match(/loveseat-upload '([^']+)' '([^']+)' '([^']+)'/)
    run('loveseat-upload', [dir, url, token])
    preview = fieldOf(answer, 'Preview')
  }
  return { screenshots, preview }
}
