import { mcpClient } from './mcp.mjs'
import { playOf } from './play.mjs'
import { showcase } from './showcase.mjs'

const textOf = (answer) => answer.content.map((part) => part.text).join('\n')

/**
 * Plays the agent's part against Loveseat's MCP server: reads the Work Item, then finishes or asks as its Phase
 * needs. `shown(name, input, answer)` writes each call into the vendor's transcript; it is called before and after.
 */
export async function playAgent(server, env, shown) {
  const loveseat = mcpClient(server.url, server.headers)
  await loveseat.connect()
  let callNumber = 0
  const call = async (name, input) => {
    const id = ++callNumber
    await shown(id, name, input, null)
    const answer = await loveseat.callTool(name, input)
    await shown(id, name, input, answer)
    if (answer.isError) throw new Error(`${name}: ${textOf(answer)}`)
    return answer
  }

  const workItem = textOf(await call('read_work_item', {}))
  const screenshots = workItem.includes('**Phase:** showcase') ? await showcase(call, workItem, env) : {}
  const play = playOf(workItem, env, screenshots)
  await call(play.tool, play.input)
}
