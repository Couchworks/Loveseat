const describingKeys = ['description', 'command', 'file_path', 'pattern', 'url', 'query', 'path', 'prompt']

export function summaryOf(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) return null
  const fields = input as Record<string, unknown>
  const key = describingKeys.find((name) => typeof fields[name] === 'string')
  return key ? String(fields[key]) : null
}
