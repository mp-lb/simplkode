import {
  AttachmentId,
  type Upload,
  type UploadRequest,
} from "@mp-lb/simplcode-sessions";
import {
  ChatAttachmentId,
  isProviderSendTurnSupportedImageMimeType,
  PROVIDER_SEND_TURN_MAX_IMAGE_BYTES,
  WS_METHODS,
  type ChatAttachment,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";

/**
 * Prepares an upload. Images go to the model as images when the providers
 * accept their type and size; everything else is a file the agent reads.
 */
export const prepareUpload = (deps: SessionsDeps, request: UploadRequest) =>
  Effect.gen(function* () {
    const mimeType =
      request.mimeType.toLowerCase() || "application/octet-stream";
    const image =
      isProviderSendTurnSupportedImageMimeType(mimeType) &&
      request.sizeBytes <= PROVIDER_SEND_TURN_MAX_IMAGE_BYTES;
    const name = request.name.trim() || (image ? "image" : "file");
    const result = yield* deps
      .engine(
        WS_METHODS.attachmentsCreateUploadUrl,
        image
          ? {
              type: "image",
              name,
              mimeType: mimeType as never,
              sizeBytes: request.sizeBytes,
            }
          : { type: "file", name, mimeType, sizeBytes: request.sizeBytes },
      )
      .pipe(Effect.mapError(rejected));
    const attachment: ChatAttachment = {
      type: image ? "image" : "file",
      id: ChatAttachmentId.make(result.attachmentId),
      name,
      mimeType,
      sizeBytes: request.sizeBytes,
    } as ChatAttachment;
    deps.uploads.set(result.attachmentId, attachment);

    return {
      attachmentId: AttachmentId.make(result.attachmentId),
      kind: image ? "image" : "file",
      uploadUrl: result.relativeUrl,
    } satisfies Upload;
  });
