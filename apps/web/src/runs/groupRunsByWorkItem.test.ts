import type { Run } from '@loveseat/shared'
import { describe, expect, it } from 'vitest'
import { groupRunsByWorkItem } from './groupRunsByWorkItem'

const run = (id: number, workItemKey: string | null) => ({ id, workItemKey }) as Run

describe('groupRunsByWorkItem', () => {
  it('groups runs per Work Item, newest item first, with loose runs last', () => {
    const groups = groupRunsByWorkItem([
      run(6, 'LOVE-2'),
      run(5, null),
      run(4, 'LOVE-1'),
      run(3, 'LOVE-2'),
      run(2, null),
    ])

    expect(groups.map((group) => [group.workItemKey, group.runs.map((r) => r.id)])).toEqual([
      ['LOVE-2', [6, 3]],
      ['LOVE-1', [4]],
      [null, [5, 2]],
    ])
  })
})
