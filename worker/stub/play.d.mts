export type Play = { tool: 'ask' | 'finish'; input: Record<string, unknown> }
export type Shown = { screenshots?: string[]; videos?: string[]; preview?: string | null; captures?: boolean }
export function showsCaptures(workItem: string): boolean
export function playOf(workItem: string, env?: Record<string, string | undefined>, shown?: Shown): Play
