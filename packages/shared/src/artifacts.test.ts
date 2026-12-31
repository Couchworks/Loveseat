import { expect, it } from 'vitest'
import {
  readProblem,
  signReadToken,
  signUploadToken,
  verifyReadToken,
  verifyUploadToken,
  type ReadGrant,
  type UploadGrant,
} from './artifacts.ts'

const read: ReadGrant = { purpose: 'read', key: 'private/runs/12/check-1.png', expiresAt: 1000 }
const upload: UploadGrant = {
  key: 'private/runs/12/check-1.png',
  prefix: false,
  expiresAt: 1000,
  maxBytes: 100,
  contentTypes: ['image/png'],
}

it('verifies each kind of token with its own verifier', async () => {
  expect(await verifyReadToken('secret', await signReadToken('secret', read))).toEqual(read)
  expect(await verifyUploadToken('secret', await signUploadToken('secret', upload))).toEqual(upload)
})

it('never takes one kind of token for the other, though both share a secret', async () => {
  expect(await verifyUploadToken('secret', await signReadToken('secret', read))).toBeNull()
  expect(await verifyReadToken('secret', await signUploadToken('secret', upload))).toBeNull()
})

it('refuses an upload token whose payload claims another purpose', async () => {
  const claimsRead = { ...upload, purpose: 'read' } as UploadGrant
  expect(await verifyUploadToken('secret', await signUploadToken('secret', claimsRead))).toBeNull()
})

it('refuses a read token signed with another secret', async () => {
  expect(await verifyReadToken('secret', await signReadToken('another secret', read))).toBeNull()
})

it('lets a read grant read only its own key until it expires', () => {
  expect(readProblem(read, read.key, 999)).toBeNull()
  expect(readProblem(read, read.key, 1001)).toMatch(/expired/)
  expect(readProblem(read, 'private/runs/12/check-2.png', 999)).toMatch(/does not cover/)
})
