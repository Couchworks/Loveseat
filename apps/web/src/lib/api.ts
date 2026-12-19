import type { ApiRoute, ApiRoutes } from '@sofa-lite/shared'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Options<R extends ApiRoute> = {
  params?: Record<string, string | number>
  body?: ApiRoutes[R]['body']
}

async function problemOf(response: Response) {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null
  return typeof body?.error === 'string' ? body.error : `The server answered ${response.status}.`
}

export async function api<R extends ApiRoute>(
  route: R,
  { params, body }: Options<R> = {},
): Promise<ApiRoutes[R]['response']> {
  const [method, pattern] = route.split(' ')
  const path = pattern.replace(/:(\w+)/g, (_, key: string) => encodeURIComponent(String(params?.[key])))
  const response = await fetch(path, {
    method,
    headers: { accept: 'application/json', ...(body !== undefined && { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new ApiError(response.status, await problemOf(response))
  return (await response.json()) as ApiRoutes[R]['response']
}

export async function signOut() {
  await fetch('/auth/logout', { method: 'POST' })
}
