import type { ConfigResponse, GitHubResponse } from '@loveseat/shared'

export const sampleConfig = (): ConfigResponse => ({
  devLogin: false,
  githubLogin: true,
  models: {
    claude: { easy: 'haiku', medium: 'sonnet', hard: 'opus' },
    codex: { easy: 'gpt-6.1-terra', medium: 'gpt-6.2-sol', hard: 'gpt-6.3-astra' },
  },
})

export const sampleGitHub = (): GitHubResponse => ({
  configured: true,
  installations: [
    {
      id: 501,
      account: 'acme',
      repos: ['acme/storefront', 'acme/docs', 'acme/billing', 'acme/mobile', 'acme/legacy-site'],
      archived: ['acme/legacy-site'],
    },
  ],
})
