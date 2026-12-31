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
      repos: [
        'acme/admin',
        'acme/billing',
        'acme/checkout',
        'acme/design-system',
        'acme/docs',
        'acme/infra',
        'acme/legacy-site',
        'acme/mobile',
        'acme/payments-api',
        'acme/search',
        'acme/storefront',
      ],
      archived: ['acme/legacy-site'],
      // The rest are private, so New project starts their attachments private.
      public: ['acme/design-system', 'acme/docs', 'acme/legacy-site', 'acme/storefront'],
    },
    {
      id: 502,
      account: 'northwind',
      repos: ['northwind/api', 'northwind/dashboard', 'northwind/ios', 'northwind/lantern', 'northwind/website'],
      archived: [],
      public: ['northwind/api', 'northwind/website'],
    },
  ],
})
