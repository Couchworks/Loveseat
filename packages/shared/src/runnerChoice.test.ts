import { expect, it } from 'vitest'
import { runnerChoiceOf, runnerIdsInUse } from './runnerChoice.ts'

const own = { defaultRunnerId: 2, phaseRunners: { review: 3 } }
const following = { defaultRunnerId: null, phaseRunners: {} }

it('takes a pin over the Project’s own Runner, and that over the site default', () => {
  expect(runnerChoiceOf(own, 'review', 1)).toEqual({ runnerId: 3, source: 'pinned' })
  expect(runnerChoiceOf(own, 'plan', 1)).toEqual({ runnerId: 2, source: 'project' })
  expect(runnerChoiceOf(following, 'plan', 1)).toEqual({ runnerId: 1, source: 'site' })
  expect(runnerChoiceOf(following, 'plan', null)).toBeNull()
})

it('counts the site default as in use only when some Project follows it', () => {
  expect([...runnerIdsInUse([own], 1)].sort()).toEqual([2, 3])
  expect([...runnerIdsInUse([own, following], 1)].sort()).toEqual([1, 2, 3])
})
