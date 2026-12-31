import { readProblem, uploadProblem, verifyReadToken, verifyUploadToken } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { loadConfig } from '../config.ts'
import { attachmentUpload, isPrivateAttachmentUrl, mintReadToken, previewUpload } from './uploads.ts'

const artifacts = loadConfig({
  NODE_ENV: 'test',
  ARTIFACTS_URL: 'http://localhost:8787',
  WORKER_ARTIFACTS_URL: 'http://host.docker.internal:8787',
  ARTIFACTS_SIGNING_SECRET: 'secret',
  PREVIEW_HOST_SUFFIX: '.localhost',
}).artifacts!
const now = Date.UTC(2026, 11, 19)
const seconds = now / 1000
const tokenOf = (url: string) => new URL(url).searchParams.get('token')!

it('mints an hour-long token for one attachment of a Run, and its public URL', async () => {
  const upload = await attachmentUpload(artifacts, 12, 'check-1.png', 'image/png', false, now)

  expect(upload.url).toBe('http://localhost:8787/runs/12/check-1.png')
  expect(upload.uploadUrl).toMatch(/^http:\/\/host\.docker\.internal:8787\/upload\/runs\/12\/check-1\.png\?token=/)
  const grant = (await verifyUploadToken('secret', tokenOf(upload.uploadUrl)))!
  expect(grant).toMatchObject({ key: 'runs/12/check-1.png', prefix: false, expiresAt: seconds + 3600 })
  const upload1 = { contentType: 'image/png', size: 100, now: seconds }
  expect(uploadProblem(grant, { key: 'runs/12/check-1.png', ...upload1 })).toBeNull()
  expect(uploadProblem(grant, { key: 'runs/12/check-2.png', ...upload1 })?.status).toBe(403)
  expect(uploadProblem(grant, { key: 'runs/12/check-1.png', ...upload1, now: seconds + 3601 })?.status).toBe(403)
  expect(await verifyUploadToken('another secret', tokenOf(upload.uploadUrl))).toBeNull()
})

it('keeps a private attachment under private/, which only a read token for that key opens', async () => {
  const upload = await attachmentUpload(artifacts, 12, 'check-1.png', 'image/png', true, now)

  expect(upload.url).toBe('http://localhost:8787/private/runs/12/check-1.png')
  expect(isPrivateAttachmentUrl(upload.url)).toBe(true)
  expect(isPrivateAttachmentUrl('http://localhost:8787/runs/12/check-1.png')).toBe(false)
  const grant = (await verifyUploadToken('secret', tokenOf(upload.uploadUrl)))!
  expect(grant.key).toBe('private/runs/12/check-1.png')
  expect(await verifyReadToken('secret', tokenOf(upload.uploadUrl))).toBeNull()

  const read = (await verifyReadToken('secret', await mintReadToken(artifacts, grant.key, now)))!
  expect(readProblem(read, grant.key, seconds + 300)).toBeNull()
  expect(readProblem(read, grant.key, seconds + 301)).not.toBeNull()
})

it("mints a token for every file under a branch's preview, and the preview's own host", async () => {
  const upload = await previewUpload({ ...artifacts, previewHostSuffix: '.localhost' }, 'WEB', 'loveseat/WEB-1', now)

  expect(upload.previewUrl).toBe('http://loveseat-web-1--web.localhost:8787/')
  expect(upload.uploadUrl).toBe('http://host.docker.internal:8787/upload/previews/web/loveseat-web-1/')
  const grant = (await verifyUploadToken('secret', upload.token))!
  const file = { contentType: 'text/javascript', size: 100, now: seconds }
  expect(uploadProblem(grant, { key: 'previews/web/loveseat-web-1/assets/app.js', ...file })).toBeNull()
  expect(uploadProblem(grant, { key: 'previews/web/loveseat-web-2/assets/app.js', ...file })?.status).toBe(403)
  expect(uploadProblem(grant, { key: 'previews/web/loveseat-web-1/../loveseat-web-2/a.js', ...file })?.status).toBe(403)
})
