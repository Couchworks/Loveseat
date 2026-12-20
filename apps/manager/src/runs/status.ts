import type { RunStatus } from '@loveseat/shared'

export const isActive = (status: RunStatus) => status === 'queued' || status === 'running'
