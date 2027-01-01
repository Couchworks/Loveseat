import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { RunRow } from '../db/schema.ts'
import { FlowRefused } from '../flow/context.ts'
import { tools } from '../intake/brief.ts'
import type { Intake } from '../intake/intake.ts'
import { readRepositoryGuide } from './repositoryGuide.ts'

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] })

async function answered(work: () => string | Promise<string>) {
  try {
    return text(await work())
  } catch (error) {
    if (!(error instanceof FlowRefused)) throw error
    return { ...text(error.message), isError: true }
  }
}

/** A server for one request of one Run: the tools act on that Run's Work Item. */
export function mcpServerFor(run: RunRow, intake: Intake) {
  const server = new McpServer({ name: 'loveseat', version: '1.0.0' })

  server.registerTool('read_work_item', { description: tools.read_work_item }, () =>
    answered(() => intake.readWorkItem(run)),
  )

  server.registerTool('read_repository_guide', { description: tools.read_repository_guide }, () =>
    answered(readRepositoryGuide),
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
        outcome: z.string().min(1).describe("Your Phase's outcome, as your brief names it, or `blocked`."),
        fields: z
          .record(z.string(), z.unknown())
          .optional()
          .describe('The fields your Phase asks for, as your brief shows them; `{}` when it asks for none.'),
        attachments: z
          .array(z.string())
          .optional()
          .describe(
            "URLs of files you uploaded with attachment_upload_url to keep with your Contribution; a Showcase's screenshots count already.",
          ),
      },
    },
    ({ summary, outcome, fields, attachments }) =>
      answered(() => intake.finish(run, summary, outcome, fields ?? {}, attachments ?? [])),
  )

  server.registerTool(
    'attachment_upload_url',
    {
      description: tools.attachment_upload_url,
      inputSchema: {
        name: z.string().min(1).describe('A plain file name, such as `check-1.png`.'),
        contentType: z.string().min(1).describe('Its media type, such as `image/png`.'),
      },
    },
    ({ name, contentType }) => answered(() => intake.attachmentUploadUrl(run, name, contentType)),
  )

  server.registerTool(
    'preview_upload',
    {
      description: tools.preview_upload,
      inputSchema: { dir: z.string().min(1).describe('The folder of the built site, such as `dist`.') },
    },
    ({ dir }) => answered(() => intake.previewUpload(run, dir)),
  )

  return server
}
