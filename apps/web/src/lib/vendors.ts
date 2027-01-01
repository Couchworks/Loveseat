import type { Runner, RunnerAuthKind, Vendor } from '@loveseat/shared'

export const vendorNames: Record<Vendor, string> = { claude: 'Claude Code', codex: 'Codex' }

export const authLabels: Record<Vendor, Record<RunnerAuthKind, string>> = {
  claude: { api_key: 'Anthropic API key', subscription: 'Claude subscription (sign in once)' },
  codex: { api_key: 'OpenAI API key', subscription: 'ChatGPT subscription (sign in once)' },
}

export const runnerLabel = (runner: Pick<Runner, 'name' | 'vendor'>) => `${runner.name} · ${vendorNames[runner.vendor]}`
