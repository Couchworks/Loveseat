#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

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
for (const line of lines) {
  process.stdout.write(`${line}\n`)
  await sleep(Number(process.env.SOFA_STUB_LINE_MS ?? 150))
}
