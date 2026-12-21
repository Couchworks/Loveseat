import type { Run, RunEvent, TranscriptEntry } from '@loveseat/shared'

type Usage = Pick<Run, 'costUsd' | 'durationMs' | 'inputTokens' | 'outputTokens'>

const result = (run: Usage, text: string, isError = false): TranscriptEntry => ({
  kind: 'result',
  isError,
  subtype: isError ? 'error_during_execution' : 'success',
  text,
  costUsd: run.costUsd,
  durationMs: run.durationMs,
  turns: isError ? 3 : 14,
  inputTokens: run.inputTokens ?? 0,
  outputTokens: run.outputTokens ?? 0,
  cacheReadTokens: (run.inputTokens ?? 0) * 6,
  cacheWriteTokens: Math.round((run.inputTokens ?? 0) / 3),
})

function claudeWork(run: Run, summary: string): TranscriptEntry[] {
  const subject = run.workItemKey ? `${run.workItemKey}, as the ${run.role}` : 'the prompt'
  return [
    {
      kind: 'init',
      vendor: 'claude',
      model: run.model,
      version: '2.3.1',
      cwd: `/work/${run.repo.split('/')[1]}`,
      tools: ['Bash', 'Read', 'Edit', 'Write', 'Grep', 'mcp__loveseat__read_work_item', 'mcp__loveseat__finish'],
    },
    { kind: 'system', text: 'MCP server loveseat: connected (read_work_item, ask, finish, attachment_upload_url)' },
    { kind: 'thinking', text: `I work on ${subject}. I read the Work Item first, then the code it touches.` },
    { kind: 'tool_call', id: 'call_1', name: 'mcp__loveseat__read_work_item', input: {} },
    {
      kind: 'tool_result',
      toolUseId: 'call_1',
      content: `# ${run.workItemKey ?? 'Run'}\n\n**Phase:** ${run.role ?? 'none'} · **Track:** full`,
      isError: false,
    },
    { kind: 'text', text: 'The checkout total is computed in **one place**, so the change stays small.' },
    { kind: 'tool_call', id: 'call_2', name: 'Read', input: { file_path: 'src/checkout/total.ts' } },
    {
      kind: 'tool_result',
      toolUseId: 'call_2',
      content:
        'export const totalOf = (lines: Line[]) =>\n  lines.reduce((sum, line) => sum + line.price * line.quantity, 0)\n',
      isError: false,
    },
    { kind: 'tool_call', id: 'call_3', name: 'Bash', input: { command: 'pnpm test', description: 'Run the tests' } },
    {
      kind: 'tool_result',
      toolUseId: 'call_3',
      content: 'FAIL src/checkout/total.test.ts\n  ✕ rounds each line to cents (4 ms)\n\nTests: 1 failed, 41 passed',
      isError: true,
    },
    { kind: 'thinking', text: 'The test expects each line rounded before summing. I round in totalOf.' },
    {
      kind: 'tool_call',
      id: 'call_4',
      name: 'Edit',
      input: {
        file_path: 'src/checkout/total.ts',
        old_string: 'sum + line.price',
        new_string: 'sum + cents(line.price)',
      },
    },
    { kind: 'tool_result', toolUseId: 'call_4', content: 'The file was updated.', isError: false },
    { kind: 'tool_call', id: 'call_5', name: 'Bash', input: { command: 'pnpm test', description: 'Run the tests' } },
    { kind: 'tool_result', toolUseId: 'call_5', content: 'Tests: 42 passed', isError: false },
    { kind: 'text', text: summary },
    result(run, summary),
  ]
}

function codexWork(run: Run, summary: string): TranscriptEntry[] {
  return [
    {
      kind: 'init',
      vendor: 'codex',
      model: run.model,
      version: '0.80.0',
      cwd: `/work/${run.repo.split('/')[1]}`,
      tools: [],
    },
    { kind: 'thinking', text: 'Looking for where the change lands before reading the diff.' },
    { kind: 'tool_call', id: 'shell_1', name: 'Shell', input: { command: '/bin/bash -lc \'rg -n "totalOf" src\'' } },
    {
      kind: 'tool_result',
      toolUseId: 'shell_1',
      content:
        'src/checkout/total.ts:1:export const totalOf = (lines: Line[]) =>\nsrc/checkout/Cart.tsx:12:  const total = totalOf(lines)',
      isError: false,
    },
    { kind: 'tool_call', id: 'shell_2', name: 'Shell', input: { command: "/bin/bash -lc 'pnpm test'" } },
    { kind: 'tool_result', toolUseId: 'shell_2', content: 'Tests: 42 passed', isError: false },
    { kind: 'text', text: summary },
    result(run, summary),
  ]
}

/** What the Run's transcript shows: all of it when it finished, the start while it runs, nothing while queued. */
export function numbered(run: Run, entries: TranscriptEntry[]): RunEvent[] {
  const start = Date.parse(run.startedAt ?? run.createdAt)
  return entries.map((entry, seq) => ({ seq, at: new Date(start + seq * 20_000).toISOString(), entry }))
}

// Storefront has a .loveseat/Dockerfile and Docs has none. A signed-out Runner fails before its image is picked.
const usesProjectImage = (run: Run) => run.workItemKey?.startsWith('ACME-') && !run.error?.includes('signed out')

export function transcriptOf(run: Run, summary: string): RunEvent[] {
  if (run.status === 'queued') return []
  const work = run.vendor === 'claude' ? claudeWork(run, summary) : codexWork(run, summary)
  const entries =
    run.status === 'succeeded'
      ? work
      : run.status === 'failed'
        ? [...work.slice(0, 3), result(run, run.error ?? 'The Run failed.', true)]
        : work.slice(0, run.vendor === 'claude' ? 9 : 4)
  const image: TranscriptEntry[] = usesProjectImage(run)
    ? [{ kind: 'system', text: `Using the Project's image loveseat-project-acme-${run.vendor}.` }]
    : []
  return numbered(run, [...image, ...entries])
}
