import type { QuestionRow, WorkItemRow } from '../db/schema.ts'

const trimmed = (text: string) => text.trim()

const quoted = (text: string) =>
  trimmed(text)
    .split('\n')
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n')

export const workItemUrl = (publicUrl: string, key: string) => `${publicUrl}/work-items/${key}`

export const questionComment = (
  item: WorkItemRow,
  question: QuestionRow,
  publicUrl: string,
) => `### Question · ${item.key}

${trimmed(question.text)}

Reply on this issue to answer it, or answer it in the Loveseat Inbox. The first reply from someone with write access to the repository answers it.

[See ${item.key} in Loveseat](${workItemUrl(publicUrl, item.key)})`

export const answeredInInboxComment = (item: WorkItemRow, question: QuestionRow, answer: string, by: string) =>
  `### Answer · ${item.key}

${quoted(question.text)}

**Answered by ${by} in Loveseat:**

${trimmed(answer)}`

export const inboxUrl = (publicUrl: string) => `${publicUrl}/inbox`
