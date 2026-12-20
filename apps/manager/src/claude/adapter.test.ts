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

// Run 3's ToolSearch result. The manager stored only the entries it made of it, so the line is rebuilt from its ids
// and the shape Claude Code 2.1 streams.
const toolSearchResult = JSON.stringify({
  type: 'user',
  message: {
    role: 'user',
    content: [
      {
        tool_use_id: 'toolu_015W3FMTqGSmqybZ5P9DSmpV',
        type: 'tool_result',
        content: [
          { type: 'tool_reference', tool_name: 'mcp__loveseat__read_work_item' },
          { type: 'tool_reference', tool_name: 'mcp__loveseat__finish' },
          { type: 'tool_reference', tool_name: 'mcp__loveseat__ask' },
        ],
      },
    ],
  },
  parent_tool_use_id: null,
})

it('names the tools a ToolSearch result loaded, and other blocks by their type, keeping images as images', () => {
  expect(claudeEntries(toolSearchResult)).toEqual([
    {
      kind: 'tool_result',
      toolUseId: 'toolu_015W3FMTqGSmqybZ5P9DSmpV',
      content:
        'Loaded tool mcp__loveseat__read_work_item\nLoaded tool mcp__loveseat__finish\nLoaded tool mcp__loveseat__ask',
      isError: false,
    },
  ])
  const mixed = JSON.stringify({
    type: 'user',
    message: {
      content: [
        {
          type: 'tool_result',
          tool_use_id: 't',
          content: [{ type: 'image', source: {} }, { type: 'search_result' }],
        },
      ],
    },
  })
  expect(claudeEntries(mixed)).toMatchObject([{ content: '[image]\n[search_result]' }])
})
