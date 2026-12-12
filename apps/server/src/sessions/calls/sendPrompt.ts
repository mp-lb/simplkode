import type { Delivery, Prompt, SessionId } from "@mp-lb/simplkode-sessions";
import { MessageId, ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { commandIdFor } from "../commandIdFor.ts";
import { newIds } from "../newIds.ts";
import { alreadyDone } from "./alreadyDone.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { dispatch } from "./dispatch.ts";
import { refuseNativeSubagent } from "./refuseNativeSubagent.ts";
import { refusePlanCommand } from "./refusePlanCommand.ts";
import { resolveAttachments } from "./resolveAttachments.ts";

/**
 * Sends a follow-up. While the agent works, the engine steers it, or queues
 * it as the next turn when asked to. A repeat of the client's command is
 * answered from the first try, without taking its attachments again.
 */
export const sendPrompt = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
    readonly prompt: Prompt;
    readonly delivery?: Delivery | undefined;
  },
) =>
  Effect.gen(function* () {
    if (yield* alreadyDone(deps, input.commandId)) return;
    yield* refusePlanCommand(input.prompt);
    yield* refuseNativeSubagent(deps, input.id, "take messages");
    const attachments = yield* resolveAttachments(
      deps,
      input.prompt.attachments,
    );
    yield* dispatch(deps, {
      type: "message.dispatch",
      commandId: commandIdFor(input.commandId),
      createdBy: "user",
      creationSource: "web",
      threadId: ThreadId.make(input.id),
      messageId:
        input.commandId === undefined
          ? newIds.message()
          : MessageId.make(input.commandId),
      text: input.prompt.text,
      attachments,
      ...(input.delivery === "queue"
        ? {
            explicitQueue: true as const,
            dispatchMode: { type: "queue_after_active" as const },
          }
        : {
            deliveryIntent: "auto" as const,
            dispatchMode: { type: "start_immediately" as const },
          }),
    });
  });
