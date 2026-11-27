import type { AttachmentId } from "@mp-lb/simplcode-sessions"

/** A file added to the composer, uploaded to the local server as soon as it's added. */
export type ComposerAttachment = {
  readonly id: string
  readonly file: File
  readonly name: string
  /** An object URL for image thumbnails. */
  readonly previewUrl: string | null
  readonly upload:
    | { readonly status: "uploading" }
    | { readonly status: "ready"; readonly attachmentId: AttachmentId }
    | { readonly status: "failed"; readonly reason: string }
}
