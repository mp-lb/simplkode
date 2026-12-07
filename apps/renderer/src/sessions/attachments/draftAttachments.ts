import type { DraftAttachment } from "@mp-lb/simplkode-app"
import type { ComposerAttachment } from "./ComposerAttachment"

/** The uploaded attachments, as a draft keeps them; ones still uploading or failed are left out. */
export function draftAttachments(
  attachments: ReadonlyArray<ComposerAttachment>
): DraftAttachment[] {
  return attachments.flatMap((attachment) =>
    attachment.upload.status === "ready"
      ? [
          {
            id: attachment.upload.attachmentId,
            name: attachment.name,
            kind: attachment.upload.kind,
          },
        ]
      : []
  )
}
