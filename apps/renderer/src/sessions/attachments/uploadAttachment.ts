import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import { resolveAssetUrl } from "@mp-lb/simplcode-client-runtime/state/assets"
import { runAttachmentUploadCycle } from "@mp-lb/simplcode-client-runtime/state/attachments"
import * as Effect from "effect/Effect"
import { appAtomRegistry } from "~/rpc/atomRegistry"
import { readPreparedConnection } from "~/state/session"
import type { ComposerAttachment } from "./ComposerAttachment"
import { attachmentEnvironment } from "./attachmentEnvironment"
import { uploadBytes } from "./uploadBytes"

/** Uploads an attachment with T3 Code's upload cycle; resolves to its new state. */
export async function uploadAttachment(
  environmentId: EnvironmentId,
  attachment: ComposerAttachment
): Promise<ComposerAttachment["upload"]> {
  const result = await Effect.runPromise(
    runAttachmentUploadCycle({
      registry: appAtomRegistry,
      createUploadUrl: attachmentEnvironment.createUploadUrl,
      remove: attachmentEnvironment.remove,
      environmentId,
      upload:
        attachment.kind === "image"
          ? {
              type: "image",
              name: attachment.name,
              mimeType: attachment.mimeType as never,
              sizeBytes: attachment.sizeBytes,
            }
          : {
              type: "file",
              name: attachment.name,
              mimeType: attachment.mimeType,
              sizeBytes: attachment.sizeBytes,
            },
      resolveUploadUrl: (relativeUrl) => {
        const connection = readPreparedConnection(environmentId)

        return connection
          ? resolveAssetUrl(connection.httpBaseUrl, relativeUrl)
          : null
      },
      transport: (url) =>
        Effect.tryPromise((signal) =>
          uploadBytes({
            url,
            file: attachment.file,
            mimeType: attachment.mimeType,
            signal,
          })
        ),
    })
  )

  if (result.status === "uploaded")
    return { status: "ready", attachmentId: result.attachmentId }

  console.error("Attachment upload failed", result.step, result.error)

  return { status: "failed", reason: describeUploadFailure(result.step) }
}

const describeUploadFailure = (step: "mint" | "resolve-url" | "transfer") =>
  step === "mint"
    ? "Upload couldn't start"
    : step === "resolve-url"
      ? "Not connected"
      : "Upload failed"
