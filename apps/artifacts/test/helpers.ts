import { signReadToken, signUploadToken, type UploadGrant } from '@loveseat/shared/artifacts'
import { exports } from 'cloudflare:workers'

const inAnHour = () => Math.floor(Date.now() / 1000) + 3600

export const tokenFor = (grant: Partial<UploadGrant> & Pick<UploadGrant, 'key'>, secret = 'test-secret') =>
  signUploadToken(secret, {
    prefix: false,
    expiresAt: inAnHour(),
    maxBytes: 1024,
    contentTypes: ['image/png'],
    ...grant,
  })

export const request = (url: string, init?: RequestInit) => exports.default.fetch(new Request(url, init))

export const put = (key: string, token: string, body: string, contentType = 'image/png') =>
  request(`https://artifacts.test/upload/${key}?token=${token}`, {
    method: 'PUT',
    headers: { 'content-type': contentType, 'content-length': String(body.length) },
    body,
  })

export const readTokenFor = (key: string, { expiresAt = inAnHour(), secret = 'test-secret' } = {}) =>
  signReadToken(secret, { purpose: 'read', key, expiresAt })

export const bytes = async (response: Response) => new TextDecoder().decode(await response.arrayBuffer())

/** Uploads `body` under `key` with a token for just that key. */
export async function store(key: string, body: string, contentType = 'image/png') {
  const response = await put(key, await tokenFor({ key, contentTypes: [contentType] }), body, contentType)
  if (response.status !== 201) throw new Error(`Storing ${key} answered ${response.status}.`)
}
