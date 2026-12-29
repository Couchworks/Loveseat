/** How long a Phase waits on GitHub for a file of the repository before it goes on without it. */
export const githubReadTimeoutMs = 10_000

export async function inTime<T>(work: Promise<T>, ms = githubReadTimeoutMs) {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('GitHub took too long to answer.')), ms)
  })
  try {
    return await Promise.race([work, timeout])
  } finally {
    clearTimeout(timer)
  }
}
