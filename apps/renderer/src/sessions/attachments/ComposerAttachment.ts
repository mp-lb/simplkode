import type { AttachmentId } from "@mp-lb/simplcode-sessions"

/**
 * A file added to the composer, uploaded to the local server as soon as it's
 * added, or an upload restored from a draft (which has no local file).
 */
export type ComposerAttachment = {
  readonly id: string
  readonly file: File | null
  readonly name: string
  /** An object URL for image thumbnails. */
  readonly previewUrl: string | null
  readonly upload:
    | { readonly status: "uploading" }
    | {
        readonly status: "ready"
        readonly attachmentId: AttachmentId
        readonly kind: "image" | "file"
      }
    | { readonly status: "failed"; readonly reason: string }
}
