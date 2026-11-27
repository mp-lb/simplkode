import { SessionError, type AttachmentId } from "@mp-lb/simplcode-sessions";
import type { ChatAttachment } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import type { SessionsDeps } from "../SessionsDeps.ts";

/** The engine's attachments for a prompt's uploaded attachment ids. */
export const resolveAttachments = (
  deps: SessionsDeps,
  ids: ReadonlyArray<AttachmentId>,
) =>
  Effect.forEach(ids, (id) => {
    const attachment = deps.uploads.get(id);
    return attachment === undefined
      ? Effect.fail(
          new SessionError({
            reason: "not_found",
            message: `No upload ${id}.`,
          }),
        )
      : Effect.succeed<ChatAttachment>(attachment);
  });
