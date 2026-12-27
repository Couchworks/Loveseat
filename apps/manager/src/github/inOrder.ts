/** Runs the work of one key at a time, in the order it was handed over; other keys don't wait for it. */
export function createInOrder() {
  const lastOf = new Map<string, Promise<void>>()
  return (key: string, work: () => Promise<void>) => {
    const done = (lastOf.get(key) ?? Promise.resolve()).then(work)
    const settled = done
      .catch(() => {})
      .then(() => {
        if (lastOf.get(key) === settled) lastOf.delete(key)
      })
    lastOf.set(key, settled)
    return done
  }
}
