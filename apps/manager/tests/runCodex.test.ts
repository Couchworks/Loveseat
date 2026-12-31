import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { loadConfig } from '../src/config.ts'
import { openDb } from '../src/db/index.ts'
import { containerSpecOf } from '../src/executor/containerSpec.ts'
import { createRunner } from '../src/runners/store.ts'
import { createRun } from '../src/runs/store.ts'

const runScript = fileURLToPath(new URL('../../../worker/run-codex.sh', import.meta.url))

it("writes the effort of the Run's Level and the forwarder into Codex's config, and no API key anywhere", () => {
  const config = loadConfig({ NODE_ENV: 'test', EFFORT_CODEX_HARD: 'xhigh' })
  const db = openDb(':memory:')
  const apiKey = 'sk-proj-never-in-the-container'
  const runner = createRunner(db, { name: 'Codex', vendor: 'codex', authKind: 'api_key', apiKey, concurrency: 1 }, 'k')
  const run = createRun(db, {
    runnerId: runner.id,
    vendor: 'codex',
    repo: 'octo-org/web',
    branch: '',
    prompt: 'Triage the Findings.',
    model: config.models.codex.hard,
    level: 'hard',
    effort: config.efforts.codex.hard,
  })
  const spec = containerSpecOf(
    run,
    runner,
    config.workerImages.codex,
    'loveseat_fwd_token',
    { env: { LOVESEAT_MCP_URL: config.workerMcpUrl, LOVESEAT_RUN_TOKEN: 't' }, mounts: [] },
    config,
  )

  const home = mkdtempSync(join(tmpdir(), 'loveseat-codex-home-'))
  const bin = mkdtempSync(join(tmpdir(), 'loveseat-codex-bin-'))
  writeFileSync(join(bin, 'codex'), '#!/bin/sh\nprintf "%s\\n" "$@"\n')
  chmodSync(join(bin, 'codex'), 0o755)
  const argv = execFileSync('sh', [runScript], {
    env: { ...spec.env, CODEX_HOME: home, PATH: `${bin}:/usr/bin:/bin` },
    encoding: 'utf8',
  })

  const toml = readFileSync(join(home, 'config.toml'), 'utf8')
  expect(toml).toContain('model = "gpt-6.3-astra"\nmodel_reasoning_effort = "xhigh"\nmodel_provider = "loveseat"\n')
  expect(toml).toContain(
    '[model_providers.loveseat]\nname = "OpenAI through Loveseat"\nbase_url = "http://host.docker.internal:3000/forward/openai/v1"\nenv_key = "LOVESEAT_FORWARD_TOKEN"\nwire_api = "responses"\n',
  )
  expect(argv.split('\n').slice(0, 5)).toEqual([
    'exec',
    '--json',
    '--ephemeral',
    '--strict-config',
    '--skip-git-repo-check',
  ])
  expect(readdirSync(home)).toEqual(['config.toml'])
  expect(JSON.stringify(spec.env) + toml).not.toContain(apiKey)
  for (const dir of [home, bin]) rmSync(dir, { recursive: true })
})
