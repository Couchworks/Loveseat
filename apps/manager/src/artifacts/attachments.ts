import type { Attachment } from '@sofa-lite/shared'
import { asc, eq } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { attachments, runs, type AttachmentRow } from '../db/schema.ts'

export const toAttachment = (row: AttachmentRow): Attachment => ({
  id: row.id,
  runId: row.runId,
  name: row.name,
  url: row.url,
  contentType: row.contentType,
  size: row.size,
  createdAt: row.createdAt,
})

export const attachmentsOfRun = (db: Db, runId: number) =>
  db.select().from(attachments).where(eq(attachments.runId, runId)).orderBy(asc(attachments.id)).all().map(toAttachment)

export const attachmentsOfWorkItem = (db: Db, workItemId: number) =>
  db
    .select({ attachment: attachments })
    .from(attachments)
    .innerJoin(runs, eq(runs.id, attachments.runId))
    .where(eq(runs.workItemId, workItemId))
    .orderBy(asc(attachments.id))
    .all()
    .map(({ attachment }) => toAttachment(attachment))

export type NewAttachment = Pick<AttachmentRow, 'name' | 'url' | 'contentType' | 'size'>

export function recordAttachments(db: Db, runId: number, files: NewAttachment[]) {
  if (files.length === 0) return
  db.insert(attachments)
    .values(files.map((file) => ({ ...file, runId })))
    .onConflictDoNothing()
    .run()
}
