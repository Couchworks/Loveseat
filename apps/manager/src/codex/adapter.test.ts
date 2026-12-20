import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { codexAdapter } from './adapter.ts'

const fixture = readFileSync(new URL('../../../../worker/stub/codex-transcript.jsonl', import.meta.url), 'utf8')

const entriesOf = (...lines: string[]) => lines.flatMap(codexAdapter('gpt-6.2-sol'))

it('turns the recorded codex exec --json transcript into entries, with tokens but no cost', () => {
  const entries = fixture.split('\n').flatMap(codexAdapter('gpt-6.2-sol'))

  expect(entries.map((entry) => entry.kind)).toEqual([
    'init',
    'thinking',
    'text',
    'tool_call',
    'tool_result',
    'tool_call',
    'tool_result',
    'thinking',
    'text',
    'result',
  ])
  expect(entries[0]).toEqual({
    kind: 'init',
    vendor: 'codex',
    model: 'gpt-6.2-sol',
    version: null,
    cwd: null,
    tools: [],
  })
  expect(entries[3]).toEqual({
    kind: 'tool_call',
    id: 'item_2',
    name: 'Shell',
    input: { command: "/bin/bash -lc 'ls -la'" },
  })
  expect(entries[4]).toMatchObject({ kind: 'tool_result', toolUseId: 'item_2', isError: false })
  expect(entries[6]).toEqual({
    kind: 'tool_result',
    toolUseId: 'item_3',
    content: 'cat: package.json: No such file or directory\n(exit code 1)',
    isError: true,
  })
  expect(entries.at(-1)).toEqual({
    kind: 'result',
    isError: false,
    subtype: 'success',
    text: "The repository holds only a README. Next I'll read the Work Item.",
    costUsd: null,
    durationMs: null,
    turns: 1,
    inputTokens: 6500,
    outputTokens: 820,
    cacheReadTokens: 18000,
    cacheWriteTokens: 0,
  })
})

it('names an MCP tool call as Claude Code does and keeps its result, or its error when it failed', () => {
  const call = {
    id: 'item_2',
    type: 'mcp_tool_call',
    server: 'loveseat',
    tool: 'finish',
    arguments: { outcome: 'reviewed' },
  }
  const entries = entriesOf(
    JSON.stringify({ type: 'item.started', item: { ...call, result: null, error: null, status: 'in_progress' } }),
    JSON.stringify({
      type: 'item.completed',
      item: { ...call, result: { content: [{ type: 'text', text: 'Finished.' }] }, error: null, status: 'completed' },
    }),
    JSON.stringify({
      type: 'item.completed',
      item: { ...call, id: 'item_3', result: null, error: { message: 'No such outcome.' }, status: 'failed' },
    }),
  )

  expect(entries).toEqual([
    { kind: 'tool_call', id: 'item_2', name: 'mcp__loveseat__finish', input: { outcome: 'reviewed' } },
    { kind: 'tool_result', toolUseId: 'item_2', content: 'Finished.', isError: false },
    { kind: 'tool_call', id: 'item_3', name: 'mcp__loveseat__finish', input: { outcome: 'reviewed' } },
    { kind: 'tool_result', toolUseId: 'item_3', content: 'No such outcome.', isError: true },
  ])
})

it('lists a file change by path, and keeps an item of another kind as a call named by its kind', () => {
  const entries = entriesOf(
    '{"type":"item.completed","item":{"id":"item_3","type":"file_change","changes":[{"path":"/work/web/b.txt","kind":"add"},{"path":"/work/web/a.txt","kind":"update"}],"status":"completed"}}',
    '{"type":"item.completed","item":{"id":"item_7","type":"web_search","query":"sofa factory","status":"completed"}}',
  )

  expect(entries[0]).toMatchObject({ kind: 'tool_call', name: 'FileChange' })
  expect(entries[1]).toMatchObject({ content: 'add /work/web/b.txt\nupdate /work/web/a.txt', isError: false })
  expect(entries[2]).toEqual({ kind: 'tool_call', id: 'item_7', name: 'web_search', input: { query: 'sofa factory' } })
})

it('ends with an error result when the turn fails, and keeps errors and lines that are not JSON as system entries', () => {
  const entries = entriesOf(
    '{"type":"error","message":"Reconnecting... 1/5"}',
    'Reading additional input from stdin...',
    '{"type":"turn.failed","error":{"message":"stream disconnected"}}',
  )

  expect(entries).toEqual([
    { kind: 'system', text: 'error: Reconnecting... 1/5' },
    { kind: 'system', text: 'Reading additional input from stdin...' },
    expect.objectContaining({
      kind: 'result',
      isError: true,
      subtype: 'failed',
      text: 'stream disconnected',
      costUsd: null,
    }),
  ])
})
