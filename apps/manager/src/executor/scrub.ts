export const scrubbed = '[secret]'

export function scrubberOf(secrets: (string | null)[]) {
  const known = secrets.filter((secret): secret is string => Boolean(secret && secret.length >= 4))
  return (text: string) => known.reduce((clean, secret) => clean.replaceAll(secret, scrubbed), text)
}
