import { isSafeKey, readProblem, verifyReadToken } from '@loveseat/shared/artifacts'
import { serveObject } from './serveObject.ts'

const noStore = { 'cache-control': 'private, no-store' }

const refuse = (status: 401 | 403 | 404, error: string) => Response.json({ error }, { status, headers: noStore })

// Never from the query string: a URL with its token in it could be forwarded as a working link.
const bearerOf = (request: Request) => request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]

/**
 * Serves a `private/…` key only with a read token the manager signed for exactly that key. The token is checked
 * before the bucket is, so a caller without one can't learn which keys exist.
 */
export async function servePrivateFile(request: Request, env: Env, key: string) {
  const token = bearerOf(request)
  if (!token) return refuse(401, 'Send a read token as a Bearer header.')
  const grant = await verifyReadToken(env.ARTIFACTS_SIGNING_SECRET, token)
  if (!grant) return refuse(403, 'The read token is not valid.')
  const problem = readProblem(grant, key, Math.floor(Date.now() / 1000))
  if (problem) return refuse(403, problem)
  if (!isSafeKey(key)) return refuse(404, 'Not found.')
  return serveObject(env, key, request, noStore)
}
