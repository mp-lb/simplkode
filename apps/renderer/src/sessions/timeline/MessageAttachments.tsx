import type { ChatAttachment, EnvironmentId } from "@mp-lb/simplcode-contracts"
import { FileText } from "lucide-react"
import { AttachmentImage } from "./AttachmentImage"

/** The images and files sent with a message. */
export function MessageAttachments({
  environmentId,
  attachments,
}: {
  environmentId: EnvironmentId
  attachments: ReadonlyArray<ChatAttachment>
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {attachments.map((attachment) =>
        attachment.type === "image" ? (
          <AttachmentImage
            key={attachment.id}
            environmentId={environmentId}
            attachmentId={attachment.id}
            name={attachment.name}
          />
        ) : (
          <span
            key={attachment.id}
            className="flex max-w-60 items-center gap-1.5 border bg-background px-2 py-1 text-xs"
          >
            <FileText className="size-3.5 shrink-0" />
            <span className="truncate">{attachment.name}</span>
          </span>
        )
      )}
    </div>
  )
}
