import { expect, it } from 'vitest'
import { openDb } from './db/index.ts'
import { createSession, deleteSession, findSessionUser } from './sessions.ts'
import { upsertUser } from './users.ts'

it('finds the user behind a session until it is deleted', () => {
  const db = openDb(':memory:')
  const user = upsertUser(db, { id: 42, login: 'octo', name: 'Octo Cat', avatar_url: null })
  const { token } = createSession(db, user.id)

  expect(findSessionUser(db, token)?.login).toBe('octo')
  expect(findSessionUser(db, 'not-a-token')).toBeNull()

  deleteSession(db, token)
  expect(findSessionUser(db, token)).toBeNull()
})
