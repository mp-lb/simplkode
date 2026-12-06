import { formatBytes } from "../feed/t3like/lib/formatBytes"
import type { ComposerAttachment } from "../attachments/ComposerAttachment"

/** The chip's second line: upload progress, why it failed, or the file's size or type. */
export function attachmentDetail(attachment: ComposerAttachment): string {
  const { upload, file, name } = attachment

  if (upload.status === "uploading") return "Uploading…"
  if (upload.status === "failed") return upload.reason
  if (file) return formatBytes(file.size)

  // Restored from a draft, so there's no local file to measure.
  const extension = name.includes(".") ? name.split(".").pop() : undefined

  return extension
    ? extension.toUpperCase()
    : upload.kind === "image"
      ? "Image"
      : "File"
}
