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
    // Lined up with the message text; the box's own top padding finishes the gap below.
    <ul
      aria-label="Attachments"
      className="flex flex-wrap gap-2 px-3 pt-3 pb-1"
    >
      {attachments.map((attachment) => (
        <li key={attachment.id} className="min-w-0">
          <AttachmentChip
            attachment={attachment}
            onRemove={() => onRemove(attachment)}
          />
        </li>
      ))}
    </ul>
  )
}
