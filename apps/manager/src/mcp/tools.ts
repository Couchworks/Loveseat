import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { contributionOutcomes } from '@sofa-lite/shared'
import { z } from 'zod'
import type { RunRow } from '../db/schema.ts'
import { ToolRefused } from '../intake/agentTools.ts'
import { tools } from '../intake/brief.ts'
import type { Intake } from '../intake/intake.ts'

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] })

async function answered(work: () => string | Promise<string>) {
  try {
    return text(await work())
  } catch (error) {
    if (!(error instanceof ToolRefused)) throw error
    return { ...text(error.message), isError: true }
  }
}

/** A server for one request of one Run: the tools act on that Run's Work Item. */
export function mcpServerFor(run: RunRow, intake: Intake) {
  const server = new McpServer({ name: 'sofa', version: '1.0.0' })

  server.registerTool('read_work_item', { description: tools.read_work_item }, () =>
    answered(() => intake.readWorkItem(run)),
  )

  server.registerTool(
    'ask',
    {
      description: tools.ask,
      inputSchema: { question: z.string().min(1).describe('The Question, in Markdown, for a User to answer.') },
    },
    ({ question }) => answered(() => intake.ask(run, question)),
  )

  server.registerTool(
    'finish',
    {
      description: tools.finish,
      inputSchema: {
        summary: z.string().min(1).describe('Your Contribution in Markdown: what you did, why, and what is left.'),
        outcome: z.enum(contributionOutcomes).describe('`done` or `blocked`.'),
      },
    },
    ({ summary, outcome }) => answered(() => intake.finish(run, summary, outcome)),
  )

  return server
}
