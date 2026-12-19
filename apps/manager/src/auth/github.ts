import type { GitHubProfile } from '../users.ts'

export function authorizeUrl(clientId: string, redirectUri: string, state: string) {
  const url = new URL('https://github.com/login/oauth/authorize')
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, state }).toString()
  return url.toString()
}

export async function fetchGitHubProfile(
  credentials: { clientId: string; clientSecret: string },
  code: string,
  redirectUri: string,
): Promise<GitHubProfile> {
  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  })
  const token = (await tokenResponse.json()) as { access_token?: string; error_description?: string }
  if (!token.access_token) throw new Error(token.error_description ?? 'GitHub did not return an access token')

  const userResponse = await fetch('https://api.github.com/user', {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token.access_token}`,
      'user-agent': 'sofa-lite',
    },
  })
  if (!userResponse.ok) throw new Error(`GitHub /user answered ${userResponse.status}`)
  return (await userResponse.json()) as GitHubProfile
}
