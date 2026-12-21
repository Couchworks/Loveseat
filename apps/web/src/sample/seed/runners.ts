import type { Runner } from '@loveseat/shared'
import { ago } from '../time'

export const runnerIds = { claudeKey: 1, claudeSubscription: 2, codexSubscription: 3, codexKey: 4 } as const

const signInCommand = (vendor: string, volume: string, login: string) =>
  `docker run -it --rm -v ${volume}:/${vendor} loveseat-worker-${vendor} ${login}`

export const sampleRunners = (): Runner[] => [
  {
    id: runnerIds.claudeKey,
    name: 'Claude (API key)',
    vendor: 'claude',
    authKind: 'api_key',
    concurrency: 4,
    signInCommand: null,
    signIn: null,
    createdAt: ago(60 * 24 * 40),
  },
  {
    id: runnerIds.claudeSubscription,
    name: 'Claude Max',
    vendor: 'claude',
    authKind: 'subscription',
    concurrency: 2,
    signInCommand: signInCommand('claude', 'loveseat-claude-5a1e2b3c', 'claude auth login'),
    signIn: { state: 'signed_in', expiresAt: ago(-60 * 24 * 20), checkedAt: ago(12) },
    createdAt: ago(60 * 24 * 38),
  },
  {
    id: runnerIds.codexSubscription,
    name: 'Codex (ChatGPT)',
    vendor: 'codex',
    authKind: 'subscription',
    concurrency: 1,
    signInCommand: signInCommand('codex', 'loveseat-codex-9f8e7d6c', 'codex login --device-auth'),
    signIn: { state: 'signed_out', expiresAt: null, checkedAt: ago(35) },
    createdAt: ago(60 * 24 * 20),
  },
  {
    id: runnerIds.codexKey,
    name: 'Codex (API key)',
    vendor: 'codex',
    authKind: 'api_key',
    concurrency: 3,
    signInCommand: null,
    signIn: null,
    createdAt: ago(60 * 24 * 15),
  },
]
