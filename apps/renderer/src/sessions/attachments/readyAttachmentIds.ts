import type { AttachmentId } from "@mp-lb/simplkode-sessions"
import type { ComposerAttachment } from "./ComposerAttachment"

/** The uploaded attachment ids, or null while any upload isn't ready. */
export function readyAttachmentIds(
  attachments: ReadonlyArray<ComposerAttachment>
): AttachmentId[] | null {
  const ids: AttachmentId[] = []

  for (const attachment of attachments) {
    if (attachment.upload.status !== "ready") return null

    ids.push(attachment.upload.attachmentId)
  }

  return ids
}
