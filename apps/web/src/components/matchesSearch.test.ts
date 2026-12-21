import { describe, expect, it } from 'vitest'
import { matchesSearch } from './matchesSearch'

describe('matchesSearch', () => {
  it('ignores case', () => {
    expect(matchesSearch('acme/docs', 'ACME/D')).toBe(true)
  })

  it('matches any part of the label', () => {
    expect(matchesSearch('acme/billing', 'bill')).toBe(true)
    expect(matchesSearch('acme/docs', 'bill')).toBe(false)
  })

  it('matches the owner', () => {
    expect(matchesSearch('acme/storefront', 'acme')).toBe(true)
    expect(matchesSearch('northwind/api', 'acme')).toBe(false)
  })

  it('trims the query', () => {
    expect(matchesSearch('acme/billing', '  bill ')).toBe(true)
  })

  it('matches everything on a blank query', () => {
    expect(matchesSearch('acme/docs', '')).toBe(true)
    expect(matchesSearch('acme/docs', '   ')).toBe(true)
  })

  it('matches nothing that is not in the label', () => {
    expect(matchesSearch('acme/docs', 'zzz')).toBe(false)
  })
})
