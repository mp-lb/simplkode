import {
  isProviderSendTurnSupportedImageMimeType,
  PROVIDER_SEND_TURN_MAX_IMAGE_BYTES,
} from "@mp-lb/simplcode-contracts"
import { composerFileAttachmentMimeType } from "~/components/chat/composerAttachmentFiles"
import type { ComposerAttachment } from "./ComposerAttachment"

/**
 * Images go to the agent as images when the provider accepts their type and
 * size; everything else goes as a file the agent can read from disk.
 */
export function createComposerAttachment(file: File): ComposerAttachment {
  const image =
    isProviderSendTurnSupportedImageMimeType(file.type) &&
    file.size <= PROVIDER_SEND_TURN_MAX_IMAGE_BYTES

  return {
    id: crypto.randomUUID(),
    file,
    kind: image ? "image" : "file",
    name: file.name || (image ? "image" : "file"),
    mimeType: image
      ? file.type.toLowerCase()
      : composerFileAttachmentMimeType(file),
    sizeBytes: file.size,
    previewUrl: image ? URL.createObjectURL(file) : null,
    upload: { status: "uploading" },
  }
}
