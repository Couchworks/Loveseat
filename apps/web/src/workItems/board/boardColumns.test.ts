import { phaseKeys, workItemStatuses, type PhaseKey, type WorkItem, type WorkItemStatus } from '@loveseat/shared'
import { describe, expect, it } from 'vitest'
import { boardColumns, columnOf } from './boardColumns'

const item = (key: string, phase: PhaseKey, status: WorkItemStatus, updatedAt = '2026-01-01T00:00:00.000Z') =>
  ({ id: Number(key.split('-')[1]), key, projectKey: 'ACME', title: key, phase, status, updatedAt }) as WorkItem

const columnKeysOf = (key: string, columns: ReturnType<typeof boardColumns>) =>
  columns.filter((column) => column.items.some((i) => i.key === key)).map((column) => column.key)

describe('boardColumns', () => {
  it('has the Phases in Flow order, then Done and Closed, even when empty', () => {
    expect(boardColumns([]).map((column) => column.key)).toEqual([
      'triage',
      'spec',
      'plan',
      'implement',
      'review',
      'integrate',
      'showcase',
      'validate',
      'done',
      'closed',
    ])
  })

  it('places done and closed Work Items by status, whatever their Phase', () => {
    const columns = boardColumns([
      item('ACME-1', 'validate', 'done'),
      item('ACME-2', 'spec', 'closed'),
      item('ACME-3', 'implement', 'failed'),
    ])
    expect(columnKeysOf('ACME-1', columns)).toEqual(['done'])
    expect(columnKeysOf('ACME-2', columns)).toEqual(['closed'])
    expect(columnKeysOf('ACME-3', columns)).toEqual(['implement'])
  })

  it('places every Work Item once, most recently updated first', () => {
    const items = phaseKeys.flatMap((phase, p) =>
      workItemStatuses.map((status, s) => {
        const n = p * workItemStatuses.length + s
        const minute = String((n * 37) % 60).padStart(2, '0')
        return item(`ACME-${n + 1}`, phase, status, `2026-01-01T${String(n % 24).padStart(2, '0')}:${minute}:00.000Z`)
      }),
    )
    const columns = boardColumns(items)
    expect(columns.reduce((sum, column) => sum + column.items.length, 0)).toBe(items.length)
    for (const i of items) expect(columnKeysOf(i.key, columns)).toEqual([columnOf(i)])
    for (const column of columns) {
      const times = column.items.map((i) => i.updatedAt)
      expect(times).toEqual([...times].sort().reverse())
    }
  })
})
