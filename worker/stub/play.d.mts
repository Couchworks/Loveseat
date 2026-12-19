export type Play = { tool: 'ask' | 'finish'; input: Record<string, unknown> }
export type Shown = { screenshots?: string[]; preview?: string | null }
export function playOf(workItem: string, env?: Record<string, string | undefined>, shown?: Shown): Play
