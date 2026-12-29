import type { FinishContract } from './types.ts'

export const contract = (outcome: string, fields: FinishContract['fields'], example: Record<string, unknown> = {}) => ({
  outcomes: [outcome] as [string],
  fields,
  example,
})
