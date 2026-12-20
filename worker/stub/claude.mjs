#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { playAgent } from './agent.mjs'

const args = process.argv.slice(2)

if (args[0] === '--version') {
  console.log('0.0.0 (stub of Claude Code)')
  process.exit(0)
}

// A sign-in is a credentials file on the Runner's volume, as for Claude Code; `auth login` writes one.
const credentials = `${process.env.CLAUDE_CONFIG_DIR}/.credentials.json`
if (args[0] === 'auth' && args[1] === 'login') {
  writeFileSync(credentials, JSON.stringify({ stub: true, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }))
  console.log('The stub of Claude Code signed in.')
  process.exit(0)
}
if (args[0] === 'auth') {
  const signIn = existsSync(credentials) ? JSON.parse(readFileSync(credentials, 'utf8')) : null
  const loginExpiresAt = signIn ? new Date(signIn.expiresAt).toISOString() : null
  console.log(JSON.stringify({ loggedIn: Boolean(signIn), authMethod: signIn ? 'claude.ai' : 'none', loginExpiresAt }))
  process.exit(signIn ? 0 : 1)
}

if (!args.includes('-p')) {
  console.error(`The stub of Claude Code doesn't know: ${args.join(' ')}`)
  process.exit(2)
}

await sleep(Number(process.env.LOVESEAT_STUB_DELAY ?? 0) * 1000)

const lines = readFileSync(new URL('./transcript.jsonl', import.meta.url), 'utf8')
  .split('\n')
  .filter(Boolean)
const result = lines.pop()

const emit = async (line) => {
  process.stdout.write(`${typeof line === 'string' ? line : JSON.stringify(line)}\n`)
  await sleep(Number(process.env.LOVESEAT_STUB_LINE_MS ?? 150))
}

for (const line of lines) await emit(line)

const mcpConfig = args.indexOf('--mcp-config')
if (mcpConfig !== -1) {
  const server = JSON.parse(readFileSync(args[mcpConfig + 1], 'utf8')).mcpServers.loveseat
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
              content: [{ type: 'tool_use', id: `toolu_stub_${number}`, name: `mcp__loveseat__${name}`, input }],
            },
          },
    ),
  )
}

await emit(result)
