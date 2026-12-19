import type { RunStatus } from '@sofa-lite/shared'

export const isActive = (status: RunStatus) => status === 'queued' || status === 'running'
