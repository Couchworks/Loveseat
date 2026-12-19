import type { RunnerAuthKind, Vendor } from '@sofa-lite/shared'

export const vendorNames: Record<Vendor, string> = { claude: 'Claude Code', codex: 'Codex' }

export const authLabels: Record<Vendor, Record<RunnerAuthKind, string>> = {
  claude: { api_key: 'Anthropic API key', subscription: 'Claude subscription (sign in once)' },
  codex: { api_key: 'OpenAI API key', subscription: 'ChatGPT subscription (sign in once)' },
}
