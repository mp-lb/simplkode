import type { ChatAttachment } from "@mp-lb/simplcode-contracts"
import type { ComposerAttachment } from "./ComposerAttachment"

/** The message's attachments, or null while any upload isn't ready. */
export function toChatAttachments(
  attachments: ReadonlyArray<ComposerAttachment>
): ChatAttachment[] | null {
  const result: ChatAttachment[] = []

  for (const attachment of attachments) {
    if (attachment.upload.status !== "ready") return null

    result.push({
      type: attachment.kind,
      id: attachment.upload.attachmentId,
      name: attachment.name,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
    } as ChatAttachment)
  }

  return result
}
