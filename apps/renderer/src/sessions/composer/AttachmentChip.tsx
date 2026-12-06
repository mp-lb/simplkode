import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ComposerAttachment } from "../attachments/ComposerAttachment"
import { attachmentDetail } from "./attachmentDetail"
import { AttachmentThumbnail } from "./AttachmentThumbnail"

/** An attachment waiting in the composer: thumbnail, name, upload state, remove. */
export function AttachmentChip({
  attachment,
  onRemove,
}: {
  attachment: ComposerAttachment
  onRemove: () => void
}) {
  const failed = attachment.upload.status === "failed"

  return (
    <div
      className={cn(
        "flex h-12 w-56 max-w-full items-center gap-2 border bg-muted/40 p-1",
        failed && "border-destructive/60 bg-destructive/5"
      )}
      title={attachment.name}
    >
      <AttachmentThumbnail attachment={attachment} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-xs font-medium">{attachment.name}</span>
        <span
          className={cn(
            "truncate text-xs text-muted-foreground",
            failed && "text-destructive"
          )}
        >
          {attachmentDetail(attachment)}
        </span>
      </div>
      <button
        type="button"
        aria-label={`Remove ${attachment.name}`}
        title="Remove"
        className="flex size-6 shrink-0 items-center justify-center text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
        onClick={onRemove}
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}
