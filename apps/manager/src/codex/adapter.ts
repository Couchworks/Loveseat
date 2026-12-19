import type { TranscriptEntry } from '@sofa-lite/shared'

type Json = Record<string, unknown>
type ToolCall = Extract<TranscriptEntry, { kind: 'tool_call' }>
type ToolResult = Extract<TranscriptEntry, { kind: 'tool_result' }>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const str = (value: unknown) => (typeof value === 'string' ? value : null)
const num = (value: unknown) => (typeof value === 'number' ? value : null)

const callKinds = ['command_execution', 'mcp_tool_call', 'file_change']

function callOf(item: Json): ToolCall {
  const id = str(item.id) ?? ''
  switch (item.type) {
    case 'command_execution':
      return { kind: 'tool_call', id, name: 'Shell', input: { command: str(item.command) ?? '' } }
    case 'mcp_tool_call':
      return { kind: 'tool_call', id, name: `mcp__${item.server}__${item.tool}`, input: item.arguments ?? {} }
    case 'file_change':
      return { kind: 'tool_call', id, name: 'FileChange', input: { changes: item.changes ?? [] } }
    default: {
      const { id: _id, type, status: _status, ...input } = item
      return { kind: 'tool_call', id, name: str(type) ?? 'unknown', input }
    }
  }
}

const textOfParts = (content: unknown) =>
  Array.isArray(content)
    ? content.map((part) => (isObject(part) && part.type === 'text' ? String(part.text ?? '') : `[${part?.type}]`))
    : []

function resultOf(item: Json): ToolResult {
  const toolUseId = str(item.id) ?? ''
  const failed = item.status === 'failed'
  switch (item.type) {
    case 'command_execution': {
      const output = str(item.aggregated_output) ?? ''
      const exitCode = num(item.exit_code)
      const ended = exitCode !== null && exitCode !== 0 ? `(exit code ${exitCode})` : ''
      const content = output && ended && !output.endsWith('\n') ? `${output}\n${ended}` : `${output}${ended}`
      return { kind: 'tool_result', toolUseId, content, isError: failed || ended !== '' }
    }
    case 'mcp_tool_call': {
      const error = isObject(item.error) ? str(item.error.message) : null
      const content = error ?? textOfParts(isObject(item.result) ? item.result.content : null).join('\n')
      return { kind: 'tool_result', toolUseId, content, isError: failed || error !== null }
    }
    case 'file_change': {
      const changes = Array.isArray(item.changes) ? item.changes.filter(isObject) : []
      const content = changes.map((change) => `${change.kind} ${change.path}`).join('\n')
      return { kind: 'tool_result', toolUseId, content, isError: failed }
    }
    default:
      return { kind: 'tool_result', toolUseId, content: str(item.status) ?? 'completed', isError: failed }
  }
}

function usageOf(usage: unknown) {
  const tokens = isObject(usage) ? usage : {}
  const cached = num(tokens.cached_input_tokens) ?? 0
  return {
    // OpenAI counts cached input inside input_tokens; Claude Code counts it apart.
    inputTokens: Math.max(0, (num(tokens.input_tokens) ?? 0) - cached),
    outputTokens: num(tokens.output_tokens) ?? 0,
    cacheReadTokens: cached,
    cacheWriteTokens: num(tokens.cache_write_input_tokens) ?? 0,
  }
}

/**
 * Reads `codex exec --json` line by line. It keeps which calls it has shown started and the last message, so it
 * is made once per Run. Codex reports tokens but no cost.
 */
export function codexAdapter(model: string) {
  const started = new Set<string>()
  let lastMessage: string | null = null
  let turns = 0

  function fromItem(event: string, item: Json): TranscriptEntry[] {
    const id = str(item.id) ?? ''
    if (event === 'item.started') {
      if (!callKinds.includes(String(item.type))) return []
      started.add(id)
      return [callOf(item)]
    }
    if (event !== 'item.completed') return []
    switch (item.type) {
      case 'agent_message':
        lastMessage = str(item.text)
        return lastMessage ? [{ kind: 'text', text: lastMessage }] : []
      case 'reasoning':
        return str(item.text) ? [{ kind: 'thinking', text: str(item.text)! }] : []
      case 'error':
        return [{ kind: 'system', text: `error: ${str(item.message) ?? 'unknown'}` }]
      case 'todo_list':
        return []
      default: {
        const call = started.delete(id) ? [] : [callOf(item)]
        return [...call, resultOf(item)]
      }
    }
  }

  return (raw: string): TranscriptEntry[] => {
    const text = raw.trim()
    if (!text) return []
    let line: unknown
    try {
      line = JSON.parse(text)
    } catch {
      return [{ kind: 'system', text }]
    }
    if (!isObject(line)) return [{ kind: 'system', text }]

    switch (line.type) {
      case 'thread.started':
        return [{ kind: 'init', vendor: 'codex', model, version: null, cwd: null, tools: [] }]
      case 'turn.started':
        turns++
        return []
      case 'item.started':
      case 'item.completed':
        return isObject(line.item) ? fromItem(line.type, line.item) : []
      case 'turn.completed':
      case 'turn.failed': {
        const failed = line.type === 'turn.failed'
        const error = isObject(line.error) ? str(line.error.message) : null
        return [
          {
            kind: 'result',
            isError: failed,
            subtype: failed ? 'failed' : 'success',
            text: failed ? error : lastMessage,
            costUsd: null,
            durationMs: null,
            turns,
            ...usageOf(line.usage),
          },
        ]
      }
      case 'error':
        return [{ kind: 'system', text: `error: ${str(line.message) ?? 'unknown'}` }]
      default:
        return []
    }
  }
}
