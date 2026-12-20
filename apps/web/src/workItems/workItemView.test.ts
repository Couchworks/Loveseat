import type { PhaseKey, WorkItem, WorkItemStatus } from '@loveseat/shared'
import { describe, expect, it } from 'vitest'
import { filterOptions, filterWorkItems, groupWorkItems, parseView } from './workItemView'

const item = (key: string, title: string, phase: PhaseKey, status: WorkItemStatus) =>
  ({
    id: Number(key.split('-')[1]) + (key.startsWith('SOFA') ? 100 : 0),
    key,
    projectKey: key.split('-')[0],
    title,
    phase,
    status,
  }) as WorkItem

const items = [
  item('SOFA-2', 'Dark mode', 'review', 'running'),
  item('LOVE-3', 'Group work items', 'implement', 'running'),
  item('LOVE-2', 'Group runs', 'validate', 'done'),
  item('SOFA-1', 'Sign in with GitHub', 'implement', 'failed'),
  item('LOVE-1', 'Inbox', 'review', 'waiting_gate'),
]

const keys = (list: WorkItem[]) => list.map((i) => i.key)

describe('parseView', () => {
  it('keeps valid params and drops invalid or blank ones', () => {
    expect(parseView({ group: 'phase', project: 'LOVE', phase: 'review', status: 'done', q: 'dark' })).toEqual({
      group: 'phase',
      project: 'LOVE',
      phase: 'review',
      status: 'done',
      q: 'dark',
    })
    expect(parseView({ phase: 'nope', status: 'bogus', group: 'x', project: '', q: '  ' })).toEqual({})
    expect(parseView({ q: 123, project: 7 })).toEqual({ q: '123', project: '7' })
  })
})

describe('filterWorkItems', () => {
  it('combines project, phase, status and search with AND', () => {
    expect(keys(filterWorkItems(items, { project: 'LOVE', status: 'running' }))).toEqual(['LOVE-3'])
    expect(keys(filterWorkItems(items, { phase: 'implement' }))).toEqual(['LOVE-3', 'SOFA-1'])
    expect(keys(filterWorkItems(items, { q: ' love-3 ' }))).toEqual(['LOVE-3'])
    expect(keys(filterWorkItems(items, { q: 'GROUP', project: 'LOVE', phase: 'validate' }))).toEqual(['LOVE-2'])
    expect(keys(filterWorkItems(items, {}))).toEqual(keys(items))
  })
})

describe('groupWorkItems', () => {
  it('groups by phase in Flow order, without empty groups, keeping server order inside', () => {
    expect(groupWorkItems(items, 'phase').map((g) => [g.label, keys(g.items)])).toEqual([
      ['Implement', ['LOVE-3', 'SOFA-1']],
      ['Review', ['SOFA-2', 'LOVE-1']],
      ['Validate', ['LOVE-2']],
    ])
  })

  it('groups by status in status order with their labels, and by project alphabetically', () => {
    expect(groupWorkItems(items, 'status').map((g) => g.label)).toEqual([
      'Running',
      'Waiting for approval',
      'Failed',
      'Done',
    ])
    expect(groupWorkItems(items, 'project').map((g) => [g.label, keys(g.items)])).toEqual([
      ['LOVE', ['LOVE-3', 'LOVE-2', 'LOVE-1']],
      ['SOFA', ['SOFA-2', 'SOFA-1']],
    ])
  })
})

describe('filterOptions', () => {
  it('lists the distinct projects after All, plus a chosen project that is gone', () => {
    expect(filterOptions('project', items, {}).map((o) => o.label)).toEqual(['All projects', 'LOVE', 'SOFA'])
    expect(filterOptions('project', items, { project: 'GONE' }).map((o) => o.value)).toEqual([
      'all',
      'LOVE',
      'SOFA',
      'GONE',
    ])
  })
})
