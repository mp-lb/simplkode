import { AlertCircle, FileText, LoaderCircle, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ComposerAttachment } from "../attachments/ComposerAttachment"

/** An attachment waiting in the composer: thumbnail or name, upload state, remove. */
export function AttachmentChip({
  attachment,
  onRemove,
}: {
  attachment: ComposerAttachment
  onRemove: () => void
}) {
  const { upload } = attachment

  return (
    <div
      className={cn(
        "relative flex h-14 max-w-48 items-center gap-2 border bg-background pr-7",
        upload.status === "failed" && "border-destructive"
      )}
      title={upload.status === "failed" ? upload.reason : attachment.name}
    >
      {attachment.previewUrl ? (
        <img
          src={attachment.previewUrl}
          alt={attachment.name}
          className="h-full w-14 object-cover"
        />
      ) : (
        <FileText className="ml-2 size-5 shrink-0 text-muted-foreground" />
      )}
      <span className="truncate text-xs">{attachment.name}</span>
      {upload.status === "uploading" ? (
        <LoaderCircle
          aria-label="Uploading"
          className="size-3.5 shrink-0 animate-spin"
        />
      ) : upload.status === "failed" ? (
        <AlertCircle
          aria-label={upload.reason}
          className="size-3.5 shrink-0 text-destructive"
        />
      ) : null}
      <button
        type="button"
        aria-label={`Remove ${attachment.name}`}
        className="absolute top-1 right-1 text-muted-foreground hover:text-foreground"
        onClick={onRemove}
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}
