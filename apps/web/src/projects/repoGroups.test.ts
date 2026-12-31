import type { Installation, Project } from '@loveseat/shared'
import { describe, expect, it } from 'vitest'
import { repoGroups } from './repoGroups'

const installation = (id: number, account: string, repos: string[], archived: string[] = []): Installation => ({
  id,
  account,
  repos,
  archived,
  public: [],
})

const project = (key: string, repo: string): Project => ({
  id: 1,
  key,
  name: key,
  repo,
  label: 'loveseat',
  installationId: 501,
  defaultRunnerId: null,
  phaseRunners: {},
  previews: 'build',
  privateAttachments: false,
  privateFiles: false,
  files: null,
  createdAt: '2026-12-01T00:00:00Z',
})

const notes = (groups: ReturnType<typeof repoGroups>) =>
  Object.fromEntries(groups.flatMap((group) => group.options.map((option) => [option.value, option.note])))

describe('repoGroups', () => {
  it('keeps installation and repo order and drops installations without repos', () => {
    const groups = repoGroups(
      [
        installation(1, 'acme', ['acme/docs', 'acme/storefront']),
        installation(2, 'empty', []),
        installation(3, 'northwind', ['northwind/api']),
      ],
      [],
    )
    expect(groups.map((group) => [group.label, group.options.map((option) => option.value)])).toEqual([
      ['acme', ['acme/docs', 'acme/storefront']],
      ['northwind', ['northwind/api']],
    ])
  })

  it('names an installation without an account after its repos owner', () => {
    expect(repoGroups([installation(1, '', ['acme/docs'])], [])[0].label).toBe('acme')
  })

  it('marks a repo with its Project, whatever the case', () => {
    const groups = repoGroups([installation(1, 'acme', ['acme/storefront'])], [project('ACME', 'Acme/Storefront')])
    expect(notes(groups)['acme/storefront']).toBe('Project ACME')
  })

  it('lists every Project of a repo', () => {
    const groups = repoGroups(
      [installation(1, 'acme', ['acme/storefront'])],
      [project('ACME', 'acme/storefront'), project('SHOP', 'acme/storefront')],
    )
    expect(notes(groups)['acme/storefront']).toBe('Projects ACME, SHOP')
  })

  it('leaves repos without a Project unmarked', () => {
    const groups = repoGroups([installation(1, 'acme', ['acme/docs'])], [project('ACME', 'acme/storefront')])
    expect(notes(groups)['acme/docs']).toBeUndefined()
  })

  it('leaves archived repos out, and an installation with only archived repos', () => {
    const groups = repoGroups(
      [installation(1, 'acme', ['acme/docs', 'acme/old'], ['acme/old']), installation(2, 'zed', ['zed/x'], ['zed/x'])],
      [],
    )
    expect(groups.map((group) => group.options.map((option) => option.value))).toEqual([['acme/docs']])
  })
})
