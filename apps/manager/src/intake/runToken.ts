import { createHash, randomBytes } from 'node:crypto'

export const newRunToken = () => randomBytes(32).toString('base64url')

export const hashRunToken = (token: string) => createHash('sha256').update(token).digest('hex')
