import type { Prompt, SessionId } from "@mp-lb/simplcode-sessions";
import { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import { newIds } from "../newIds.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";
import { refuseNativeSubagent } from "./refuseNativeSubagent.ts";
import { refusePlanCommand } from "./refusePlanCommand.ts";
import { resolveAttachments } from "./resolveAttachments.ts";

/** Sends a follow-up; while the agent works, the engine steers it. */
export const sendPrompt = (
  deps: SessionsDeps,
  input: { readonly id: SessionId; readonly prompt: Prompt },
) =>
  Effect.gen(function* () {
    yield* refusePlanCommand(input.prompt);
    yield* refuseNativeSubagent(deps, input.id, "take messages");
    const attachments = yield* resolveAttachments(
      deps,
      input.prompt.attachments,
    );
    yield* dispatch(deps, {
      type: "message.dispatch",
      commandId: newIds.command(),
      createdBy: "user",
      creationSource: "web",
      threadId: ThreadId.make(input.id),
      messageId: newIds.message(),
      text: input.prompt.text,
      attachments,
      deliveryIntent: "auto",
      dispatchMode: { type: "start_immediately" },
    });
  });
