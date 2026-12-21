// vite.config.ts swaps this module for src/sample/transport.ts in the sample build, so import it as
// '@/lib/transport', never by a relative path.
export type RunEventSource = {
  addEventListener(type: string, listener: (message: MessageEvent<string>) => void): void
  close(): void
}

export const send = (url: string, init?: RequestInit) => fetch(url, init)

export const openEventSource = (url: string): RunEventSource => new EventSource(url)
