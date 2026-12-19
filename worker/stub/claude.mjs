#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { mcpClientFrom } from './mcp.mjs'
import { playOf } from './play.mjs'
import { showcase } from './showcase.mjs'

const args = process.argv.slice(2)

if (args[0] === '--version') {
  console.log('0.0.0 (stub of Claude Code)')
  process.exit(0)
}

if (args[0] === 'auth') {
  console.log('The stub of Claude Code is always signed in.')
  process.exit(0)
}

if (!args.includes('-p')) {
  console.error(`The stub of Claude Code doesn't know: ${args.join(' ')}`)
  process.exit(2)
}

await sleep(Number(process.env.SOFA_STUB_DELAY ?? 0) * 1000)

const lines = readFileSync(new URL('./transcript.jsonl', import.meta.url), 'utf8')
  .split('\n')
  .filter(Boolean)
const result = lines.pop()

const emit = async (line) => {
  process.stdout.write(`${typeof line === 'string' ? line : JSON.stringify(line)}\n`)
  await sleep(Number(process.env.SOFA_STUB_LINE_MS ?? 150))
}

for (const line of lines) await emit(line)

// With Sofa Lite's MCP server configured, play the agent's part: read the Work Item, then finish or ask as its Phase needs.
const mcpConfig = args.indexOf('--mcp-config')
if (mcpConfig !== -1) {
  const sofa = mcpClientFrom(args[mcpConfig + 1])
  await sofa.connect()
  let callNumber = 0
  const call = async (name, input) => {
    const id = `toolu_stub_${++callNumber}`
    await emit({
      type: 'assistant',
      message: { role: 'assistant', content: [{ type: 'tool_use', id, name: `mcp__sofa__${name}`, input }] },
    })
    const answer = await sofa.callTool(name, input)
    await emit({
      type: 'user',
      message: {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: id, content: answer.content, is_error: answer.isError === true }],
      },
    })
    if (answer.isError) throw new Error(`${name}: ${answer.content.map((part) => part.text).join(' ')}`)
    return answer
  }

  const workItem = (await call('read_work_item', {})).content.map((part) => part.text).join('\n')
  const shown = workItem.includes('**Phase:** showcase') ? await showcase(call, workItem, process.env) : {}
  const play = playOf(workItem, process.env, shown)
  await call(play.tool, play.input)
}

await emit(result)
