import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { claudeEntries } from './adapter.ts'

const fixture = readFileSync(new URL('../../../../worker/stub/transcript.jsonl', import.meta.url), 'utf8')

it('turns the recorded stream-json transcript into entries', () => {
  const entries = fixture.split('\n').flatMap(claudeEntries)

  expect(entries.map((entry) => entry.kind)).toEqual([
    'init',
    'thinking',
    'text',
    'tool_call',
    'tool_result',
    'tool_call',
    'tool_result',
    'tool_call',
    'tool_result',
    'text',
    'result',
  ])
  expect(entries[0]).toMatchObject({ kind: 'init', model: 'claude-sonnet-4-5', version: '2.1.353' })
  expect(entries[3]).toMatchObject({ kind: 'tool_call', id: 'toolu_01ls', name: 'Bash' })
  expect(entries[4]).toMatchObject({ kind: 'tool_result', toolUseId: 'toolu_01ls', isError: false })
  expect(entries.at(-1)).toEqual(
    expect.objectContaining({ kind: 'result', isError: false, costUsd: 0.0412, durationMs: 18342, outputTokens: 382 }),
  )
})

it('keeps a line that is not JSON as a system entry and skips noise', () => {
  expect(claudeEntries('fatal: repository not found')).toEqual([
    { kind: 'system', text: 'fatal: repository not found' },
  ])
  expect(claudeEntries('{"type":"stream_event","event":{}}')).toEqual([])
  expect(claudeEntries('   ')).toEqual([])
})
