import type { PreviewAccess } from '../config.ts'

type StorageState = {
  cookies: {
    name: string
    value: string
    domain: string
    path: string
    expires: number
    httpOnly: boolean
    secure: boolean
    sameSite: 'Lax'
  }[]
  origins: []
}

const cookieName = 'CF_Authorization'
const fallbackLifetimeSeconds = 60 * 60

const authorizationCookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((header) => header.split(';')[0]!.match(new RegExp(`^${cookieName}=(.+)$`))?.[1])
    .find((value) => value !== undefined) ?? null

const claimedExpiryOf = (jwt: string) => {
  try {
    const { exp } = JSON.parse(Buffer.from(jwt.split('.')[1]!, 'base64url').toString())
    return typeof exp === 'number' ? exp : null
  } catch {
    return null
  }
}

const expiryOf = (jwt: string) => claimedExpiryOf(jwt) ?? Math.floor(Date.now() / 1000) + fallbackLifetimeSeconds

/**
 * A browser storage state holding the Access cookie for one preview host, so the Showcaser's browser gets past
 * Cloudflare Access without the service token, which would otherwise go to every host the preview loads from.
 */
export async function previewAccessState(
  access: PreviewAccess,
  previewUrl: string,
  fetchFn: typeof fetch = fetch,
): Promise<StorageState | null> {
  const response = await fetchFn(previewUrl, {
    redirect: 'manual',
    headers: { 'cf-access-client-id': access.clientId, 'cf-access-client-secret': access.clientSecret },
  })
  const value = authorizationCookieOf(response)
  if (!value) return null
  const { hostname, protocol } = new URL(previewUrl)
  return {
    cookies: [
      {
        name: cookieName,
        value,
        domain: hostname,
        path: '/',
        expires: expiryOf(value),
        httpOnly: true,
        secure: protocol === 'https:',
        sameSite: 'Lax',
      },
    ],
    origins: [],
  }
}
