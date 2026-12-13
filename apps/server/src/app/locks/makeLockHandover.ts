import { CommandId, MessageId, ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { randomUUID } from "node:crypto";
import type * as ThreadManagementService from "../../engine/threads/ThreadManagementService.ts";
import type { LockHandover } from "./LockHandover.ts";

/**
 * Hands a lock over with a message to its new holder, as the engine sends
 * delegated tasks' results: it starts a turn when the chat is idle, or
 * waits for the one under way. A chat that can't take it just isn't woken.
 */
export const makeLockHandover =
  (
    threads: Pick<
      ThreadManagementService.ThreadManagementServiceShape,
      "dispatch"
    >,
  ): LockHandover =>
  (sessionId, lock) => {
    const text = `You now hold the lock \`${lock.name}\`. Carry on with what you needed it for, and release it with the \`lock\` tool as soon as you're done.`;
    return threads
      .dispatch({
        type: "message.dispatch",
        commandId: CommandId.make(`command:lock-handover:${randomUUID()}`),
        threadId: ThreadId.make(sessionId),
        messageId: MessageId.make(randomUUID()),
        text,
        notification: {
          source: { kind: "system" },
          outcome: "updated",
          summary: `The lock ${lock.name} is yours`,
          detail: text,
        },
        attachments: [],
        dispatchMode: { type: "queue_after_active" },
        createdBy: "system",
        creationSource: "server",
      })
      .pipe(
        Effect.asVoid,
        Effect.catchCause((cause) =>
          Effect.logWarning("app.lock-handover-failed", {
            sessionId,
            lock: lock.name,
            cause,
          }),
        ),
      );
  };
