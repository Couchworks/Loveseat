import type { User } from '@loveseat/shared'
import { ago } from '../time'

// CI greps for this login to tell the sample bundle from the production one: keep it out of other code.
export const sampleUser = (): User => ({
  id: 1,
  githubId: 1000001,
  login: 'sam-sample',
  name: 'Sam Sample',
  avatarUrl: null,
  createdAt: ago(60 * 24 * 30),
})
