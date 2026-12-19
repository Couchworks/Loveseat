import type { Config } from '../config.ts'

export const sessionCookie = 'sofa_session'
export const stateCookie = 'sofa_oauth_state'

export const cookieOptions = (config: Config) =>
  ({ httpOnly: true, secure: config.production, sameSite: 'Lax', path: '/' }) as const
