export type Play = { tool: 'ask' | 'finish'; input: Record<string, unknown> }
export function playOf(workItem: string, env?: Record<string, string | undefined>): Play
