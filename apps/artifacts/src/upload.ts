import { uploadProblem, verifyUploadToken } from '@sofa-lite/shared/artifacts'

const tokenOf = (request: Request) =>
  new URL(request.url).searchParams.get('token') ?? request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]

/** Stores the body under `key` when the request carries a token the manager signed that covers it. */
export async function upload(request: Request, env: Env, key: string) {
  const token = tokenOf(request)
  if (!token) return Response.json({ error: 'Send the upload token as ?token= or a Bearer header.' }, { status: 401 })
  const grant = await verifyUploadToken(env.ARTIFACTS_SIGNING_SECRET, token)
  if (!grant) return Response.json({ error: 'The upload token is not valid.' }, { status: 403 })

  const contentType = request.headers.get('content-type') ?? ''
  const length = request.headers.get('content-length')
  const size = length === null || !/^\d+$/.test(length) ? null : Number(length)
  const problem = uploadProblem(grant, { key, contentType, size, now: Math.floor(Date.now() / 1000) })
  if (problem) return Response.json({ error: problem.message }, { status: problem.status })

  const stored = await env.ARTIFACTS.put(key, request.body, { httpMetadata: { contentType } })
  return Response.json({ key, size: stored?.size ?? size }, { status: 201 })
}
