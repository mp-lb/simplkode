import { AttachmentId, type Attachment } from "@mp-lb/simplkode-sessions";
import type { ChatAttachment } from "@mp-lb/simplkode-contracts";

/** Our attachment for one of the engine's chat attachments; null for unknown kinds. */
export const toAttachment = (
  attachment: ChatAttachment,
  attachmentUrl: (attachment: ChatAttachment) => string,
): Attachment | null =>
  attachment.type === "image" || attachment.type === "file"
    ? {
        id: AttachmentId.make(attachment.id),
        kind: attachment.type,
        name: attachment.name,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
        url: attachmentUrl(attachment),
      }
    : null;
