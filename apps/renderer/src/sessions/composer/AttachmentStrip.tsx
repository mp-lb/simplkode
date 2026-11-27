import type { ComposerAttachment } from "../attachments/ComposerAttachment"
import { AttachmentChip } from "./AttachmentChip"

/** The composer's attachments, above the message box. */
export function AttachmentStrip({
  attachments,
  onRemove,
}: {
  attachments: ReadonlyArray<ComposerAttachment>
  onRemove: (attachment: ComposerAttachment) => void
}) {
  if (attachments.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2 px-2 pt-2">
      {attachments.map((attachment) => (
        <AttachmentChip
          key={attachment.id}
          attachment={attachment}
          onRemove={() => onRemove(attachment)}
        />
      ))}
    </div>
  )
}
