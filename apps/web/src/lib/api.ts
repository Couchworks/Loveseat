import type { ApiPath, ApiRoutes } from '@sofa-lite/shared'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function getJson<P extends ApiPath>(path: P): Promise<ApiRoutes[P]> {
  const response = await fetch(path, { headers: { accept: 'application/json' } })
  if (!response.ok) throw new ApiError(response.status, `${path} answered ${response.status}`)
  return (await response.json()) as ApiRoutes[P]
}

export async function signOut() {
  await fetch('/auth/logout', { method: 'POST' })
}
