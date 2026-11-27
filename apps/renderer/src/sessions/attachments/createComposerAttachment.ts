import type { ComposerAttachment } from "./ComposerAttachment"

/** A composer attachment for a file, with a thumbnail when it's an image. */
export function createComposerAttachment(file: File): ComposerAttachment {
  return {
    id: crypto.randomUUID(),
    file,
    name: file.name || "file",
    previewUrl: file.type.startsWith("image/")
      ? URL.createObjectURL(file)
      : null,
    upload: { status: "uploading" },
  }
}
