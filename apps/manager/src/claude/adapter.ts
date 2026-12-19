import type { TranscriptEntry } from '@sofa-lite/shared'

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const str = (value: unknown) => (typeof value === 'string' ? value : null)
const num = (value: unknown) => (typeof value === 'number' ? value : null)

function resultPart(part: unknown): string {
  if (!isObject(part)) return ''
  switch (part.type) {
    case 'text':
      return String(part.text ?? '')
    case 'image':
      return '[image]'
    // ToolSearch answers with references to the tools it loaded.
    case 'tool_reference':
      return `Loaded tool ${str(part.tool_name) ?? 'unknown'}`
    default:
      return `[${str(part.type) ?? 'unknown'}]`
  }
}

function resultContent(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.map(resultPart).join('\n')
}

function contentBlocks(line: Json): Json[] {
  const message = line.message
  if (!isObject(message) || !Array.isArray(message.content)) return []
  return message.content.filter(isObject)
}

function fromAssistant(line: Json): TranscriptEntry[] {
  return contentBlocks(line).flatMap((block): TranscriptEntry[] => {
    if (block.type === 'text' && str(block.text)) return [{ kind: 'text', text: str(block.text)! }]
    if (block.type === 'thinking' && str(block.thinking)) return [{ kind: 'thinking', text: str(block.thinking)! }]
    if (block.type === 'tool_use') {
      return [
        { kind: 'tool_call', id: str(block.id) ?? '', name: str(block.name) ?? 'tool', input: block.input ?? null },
      ]
    }
    return []
  })
}

function fromUser(line: Json): TranscriptEntry[] {
  return contentBlocks(line)
    .filter((block) => block.type === 'tool_result')
    .map((block) => ({
      kind: 'tool_result',
      toolUseId: str(block.tool_use_id) ?? '',
      content: resultContent(block.content),
      isError: block.is_error === true,
    }))
}

function fromResult(line: Json): TranscriptEntry {
  const usage = isObject(line.usage) ? line.usage : {}
  return {
    kind: 'result',
    isError: line.is_error === true,
    subtype: str(line.subtype) ?? 'unknown',
    text: str(line.result),
    costUsd: num(line.total_cost_usd),
    durationMs: num(line.duration_ms),
    turns: num(line.num_turns),
    inputTokens: num(usage.input_tokens) ?? 0,
    outputTokens: num(usage.output_tokens) ?? 0,
    cacheReadTokens: num(usage.cache_read_input_tokens) ?? 0,
    cacheWriteTokens: num(usage.cache_creation_input_tokens) ?? 0,
  }
}

export function claudeEntries(raw: string): TranscriptEntry[] {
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
    case 'system':
      if (line.subtype !== 'init') return []
      return [
        {
          kind: 'init',
          vendor: 'claude',
          model: str(line.model) ?? 'unknown',
          version: str(line.claude_code_version),
          cwd: str(line.cwd),
          tools: Array.isArray(line.tools) ? line.tools.filter((tool) => typeof tool === 'string') : [],
        },
      ]
    case 'assistant':
      return fromAssistant(line)
    case 'user':
      return fromUser(line)
    case 'result':
      return [fromResult(line)]
    default:
      return []
  }
}
