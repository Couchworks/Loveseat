#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { playAgent } from './agent.mjs'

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

const mcpConfig = args.indexOf('--mcp-config')
if (mcpConfig !== -1) {
  const server = JSON.parse(readFileSync(args[mcpConfig + 1], 'utf8')).mcpServers.sofa
  await playAgent(server, process.env, (number, name, input, answer) =>
    emit(
      answer
        ? {
            type: 'user',
            message: {
              role: 'user',
              content: [
                {
                  type: 'tool_result',
                  tool_use_id: `toolu_stub_${number}`,
                  content: answer.content,
                  is_error: answer.isError === true,
                },
              ],
            },
          }
        : {
            type: 'assistant',
            message: {
              role: 'assistant',
              content: [{ type: 'tool_use', id: `toolu_stub_${number}`, name: `mcp__sofa__${name}`, input }],
            },
          },
    ),
  )
}

await emit(result)
