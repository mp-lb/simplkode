import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import { deletePendingAttachmentUpload } from "@mp-lb/simplcode-client-runtime/state/attachments"
import { appAtomRegistry } from "~/rpc/atomRegistry"
import type { ComposerAttachment } from "./ComposerAttachment"
import { attachmentEnvironment } from "./attachmentEnvironment"

/** Frees a removed attachment's thumbnail and its pending upload. */
export function releaseAttachment(
  environmentId: EnvironmentId | null,
  attachment: ComposerAttachment
) {
  if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl)

  if (environmentId && attachment.upload.status === "ready")
    deletePendingAttachmentUpload({
      registry: appAtomRegistry,
      remove: attachmentEnvironment.remove,
      environmentId,
      attachmentId: attachment.upload.attachmentId,
    })
}
