import { readFileSync } from 'node:fs'

// Just enough of MCP's streamable HTTP client for the stub: JSON-RPC over POST, answered as JSON or SSE.
export function mcpClientFrom(configPath) {
  const { url, headers } = JSON.parse(readFileSync(configPath, 'utf8')).mcpServers.sofa
  let nextId = 1

  async function post(message) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify(message),
    })
    if (!response.ok) throw new Error(`MCP ${message.method} answered ${response.status}: ${await response.text()}`)
    if (message.id === undefined) return null
    const text = await response.text()
    const json = response.headers.get('content-type')?.includes('text/event-stream')
      ? text
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5))
          .at(-1)
      : text
    const reply = JSON.parse(json)
    if (reply.error) throw new Error(`MCP ${message.method} failed: ${reply.error.message}`)
    return reply.result
  }

  const request = (method, params) => post({ jsonrpc: '2.0', id: nextId++, method, params })

  return {
    async connect() {
      await request('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'sofa-lite-stub', version: '0.0.0' },
      })
      await post({ jsonrpc: '2.0', method: 'notifications/initialized' })
    },
    callTool: (name, args = {}) => request('tools/call', { name, arguments: args }),
  }
}
