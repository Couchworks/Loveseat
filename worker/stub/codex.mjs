#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { playAgent } from './agent.mjs'

const args = process.argv.slice(2)

if (args[0] === '--version') {
  console.log('codex-cli 0.0.0 (stub of Codex)')
  process.exit(0)
}

// A sign-in is auth.json in CODEX_HOME, as for Codex; `codex login` writes one.
const auth = `${process.env.CODEX_HOME}/auth.json`
if (args[0] === 'login' && args[1] === 'status') {
  console.error(existsSync(auth) ? 'Logged in using ChatGPT' : 'Not logged in')
  process.exit(existsSync(auth) ? 0 : 1)
}
if (args[0] === 'login') {
  writeFileSync(auth, JSON.stringify({ auth_mode: 'chatgpt', stub: true }))
  console.error('The stub of Codex signed in.')
  process.exit(0)
}

if (args[0] !== 'exec' || !args.includes('--json')) {
  console.error(`The stub of Codex doesn't know: ${args.join(' ')}`)
  process.exit(2)
}

await sleep(Number(process.env.LOVESEAT_STUB_DELAY ?? 0) * 1000)

// Reads the config.toml the entrypoint wrote, as Codex would: the model, and the Loveseat MCP server with its token.
const config = readFileSync(`${process.env.CODEX_HOME}/config.toml`, 'utf8')
const tableOf = (name) => config.split(/^\[/m).find((table) => table.startsWith(`${name}]`)) ?? ''
const valueIn = (table, key) => {
  const raw = new RegExp(`^${key} = (.+)$`, 'm').exec(table)?.[1]
  return raw === undefined ? undefined : JSON.parse(raw)
}

const lines = readFileSync(new URL('./codex-transcript.jsonl', import.meta.url), 'utf8')
  .split('\n')
  .filter(Boolean)
const completed = JSON.parse(lines.pop())

const emit = async (line) => {
  process.stdout.write(`${typeof line === 'string' ? line : JSON.stringify(line)}\n`)
  await sleep(Number(process.env.LOVESEAT_STUB_LINE_MS ?? 150))
}

for (const line of lines) await emit(line)

// On an API key, Codex reaches OpenAI through Loveseat's forwarder; the stub asks it for the models once.
const provider = tableOf('model_providers.loveseat')
if (provider) {
  const response = await fetch(`${valueIn(provider, 'base_url')}/models`, {
    headers: { authorization: `Bearer ${process.env[valueIn(provider, 'env_key')]}` },
  })
  await emit({
    type: 'item.completed',
    item: {
      id: 'item_forward',
      type: 'agent_message',
      text: `The model provider answered ${response.status} to GET /models.`,
    },
  })
}

const loveseat = tableOf('mcp_servers.loveseat')
if (loveseat) {
  const token = process.env[valueIn(loveseat, 'bearer_token_env_var')]
  try {
    await playAgent(
      { url: valueIn(loveseat, 'url'), headers: { authorization: `Bearer ${token}` } },
      process.env,
      (number, tool, input, answer) => {
        const item = { id: `item_mcp_${number}`, type: 'mcp_tool_call', server: 'loveseat', tool, arguments: input }
        return emit(
          answer
            ? {
                type: 'item.completed',
                item: {
                  ...item,
                  result: { content: answer.content, structured_content: null },
                  error: null,
                  status: answer.isError ? 'failed' : 'completed',
                },
              }
            : { type: 'item.started', item: { ...item, result: null, error: null, status: 'in_progress' } },
        )
      },
    )
  } catch (error) {
    await emit({ type: 'turn.failed', error: { message: String(error.message ?? error) } })
    process.exit(1)
  }
}

await emit({
  type: 'item.completed',
  item: { id: 'item_done', type: 'agent_message', text: `Done, on ${valueIn(config, 'model')}.` },
})
await emit(completed)
