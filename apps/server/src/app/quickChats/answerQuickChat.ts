import type { QuickChatId, QuickChatModelChoice } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { quickChatDrivers } from "./drivers/quickChatDrivers.ts";
import type { QuickChatTurn } from "./drivers/QuickChatTurn.ts";
import type { QuickChatsStore } from "./makeQuickChats.ts";

/** How often an arriving answer's text is shown, at most. */
const SHOW_EVERY = "50 millis";

/**
 * Streams a model's answer into a chat's last message: its text as it
 * arrives (in memory), then how it ended (stored). Stopping it, by
 * interrupting, keeps what arrived.
 */
export const answerQuickChat = (input: {
  readonly chats: QuickChatsStore;
  readonly id: QuickChatId;
  readonly messageId: string;
  readonly model: QuickChatModelChoice;
  readonly key: string;
  readonly turns: ReadonlyArray<QuickChatTurn>;
}) => {
  const { chats, id, messageId } = input;
  const driver = quickChatDrivers[input.model.provider];

  const finish = (
    status: "done" | "stopped" | "failed",
    error: string | null = null,
  ) =>
    chats
      .update(id, (chat) => ({
        ...chat,
        answering: false,
        updatedAt: new Date().toISOString(),
        messages: chat.messages.map((message) =>
          message.id === messageId ? { ...message, status, error } : message,
        ),
      }))
      .pipe(Effect.ignore);

  const answer = Effect.acquireRelease(
    Effect.sync(() => new AbortController()),
    (controller) => Effect.sync(() => controller.abort()),
  ).pipe(
    Effect.flatMap((controller) =>
      Stream.fromAsyncIterable(
        driver.streamAnswer({
          key: input.key,
          model: input.model.model,
          turns: input.turns,
          signal: controller.signal,
        }),
        (error) =>
          error instanceof Error ? error.message : `${driver.name} failed.`,
      ).pipe(
        Stream.groupedWithin(Number.POSITIVE_INFINITY, SHOW_EVERY),
        Stream.runForEach((pieces) =>
          chats
            .update(
              id,
              (chat) => ({
                ...chat,
                messages: chat.messages.map((message) =>
                  message.id === messageId
                    ? { ...message, text: message.text + pieces.join("") }
                    : message,
                ),
              }),
              { persisted: false },
            )
            .pipe(Effect.ignore),
        ),
      ),
    ),
    Effect.scoped,
  );

  return answer.pipe(
    Effect.matchEffect({
      onSuccess: () => finish("done"),
      onFailure: (message) => finish("failed", message),
    }),
    Effect.onInterrupt(() => finish("stopped")),
  );
};
