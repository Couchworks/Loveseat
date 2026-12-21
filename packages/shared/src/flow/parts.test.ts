import { expect, it } from 'vitest'
import { planFields } from './parts.ts'

const part = (title: string, dependsOn: number[] = []) => ({ title, scope: `What ${title} builds.`, dependsOn })

it('takes no Parts or 2 to 5 that depend only on earlier ones, and says what is wrong otherwise', () => {
  const problemOf = (fields: unknown) => {
    const parsed = planFields.safeParse(fields)
    return parsed.success ? null : parsed.error.issues.map((issue) => issue.message).join(' ')
  }

  expect(problemOf({})).toBeNull()
  expect(problemOf({ parts: [] })).toBeNull()
  expect(problemOf({ parts: [part('Schema'), part('API'), part('Page', [1, 2])] })).toBeNull()

  expect(problemOf({ parts: [part('Schema')] })).toBe(
    'A split needs 2 to 5 Parts; leave `parts` out to keep one Builder.',
  )
  expect(problemOf({ parts: [1, 2, 3, 4, 5, 6].map((n) => part(`Part ${n}`)) })).toBe('At most 5 Parts.')
  expect(problemOf({ parts: [part(' '), part('API')] })).toContain('Too small')
  expect(problemOf({ parts: [{ ...part('Schema'), scope: '' }, part('API')] })).toContain('Too small')
  expect(problemOf({ parts: [part('Schema'), part('API', [2])] })).toBe(
    'Part 2 depends on Part 2, but a Part may depend only on Parts listed before it.',
  )
  expect(problemOf({ parts: [part('Schema', [3]), part('API'), part('Page')] })).toBe(
    'Part 1 depends on Part 3, but a Part may depend only on Parts listed before it.',
  )
  expect(problemOf({ parts: [part('Schema'), part('API', [0])] })).toContain('Too small')
})
