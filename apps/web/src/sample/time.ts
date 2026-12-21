/** A moment the given number of minutes before now, so "3 minutes ago" stays true whenever the Preview opens. */
export const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

export const now = () => new Date().toISOString()
