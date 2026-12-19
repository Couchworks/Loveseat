import { signUploadToken, type UploadGrant } from '@sofa-lite/shared/artifacts'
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
