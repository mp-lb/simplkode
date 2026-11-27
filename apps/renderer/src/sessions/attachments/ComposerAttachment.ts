/** A file added to the composer, uploaded to the local server as soon as it's added. */
export type ComposerAttachment = {
  readonly id: string
  readonly file: File
  readonly kind: "image" | "file"
  readonly name: string
  readonly mimeType: string
  readonly sizeBytes: number
  /** An object URL for image thumbnails. */
  readonly previewUrl: string | null
  readonly upload:
    | { readonly status: "uploading" }
    | { readonly status: "ready"; readonly attachmentId: string }
    | { readonly status: "failed"; readonly reason: string }
}
