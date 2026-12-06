import { AlertCircle, FileText, ImageIcon } from "lucide-react"
import { Spinner } from "@/components/Spinner"
import type { ComposerAttachment } from "../attachments/ComposerAttachment"

/** The chip's square: the image itself, or an icon, with the upload state over it. */
export function AttachmentThumbnail({
  attachment,
}: {
  attachment: ComposerAttachment
}) {
  const { upload, previewUrl } = attachment

  const image =
    previewUrl !== null ||
    (upload.status === "ready" && upload.kind === "image")

  const Icon = image ? ImageIcon : FileText

  return (
    <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden bg-muted">
      {previewUrl ? (
        <img
          src={previewUrl}
          alt=""
          className="size-full object-cover"
          draggable={false}
        />
      ) : (
        <Icon className="size-4 text-muted-foreground" />
      )}
      {upload.status === "uploading" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-background/60">
          <Spinner label="Uploading" className="size-4" />
        </div>
      ) : upload.status === "failed" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-background/70">
          <AlertCircle aria-hidden className="size-4 text-destructive" />
        </div>
      ) : null}
    </div>
  )
}
