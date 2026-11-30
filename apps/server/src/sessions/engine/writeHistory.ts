import {
  EventId,
  MessageId,
  TurnItemId,
  type DomainEvent,
  type ThreadId,
  type TurnItem,
} from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { EventSink } from "../../engine/storage/EventSink.ts";

/** A message from before the thread existed, such as one from an imported conversation. */
export interface HistoryMessage {
  /** `notice`: something that happened, shown as a notice rather than a message. */
  readonly role: "user" | "assistant" | "notice";
  readonly text: string;
  readonly at: string;
}

/**
 * Writes earlier conversation into a thread that has no runs yet: a notice,
 * then each message (or notice) as a finished, run-less turn item. Mirrors T3's agent
 * session importer (apps/server/src/project/AgentSessionImporter.ts upstream).
 */
export const writeHistory = (input: {
  readonly threadId: ThreadId;
  readonly notice: string;
  readonly messages: ReadonlyArray<HistoryMessage>;
}) =>
  Effect.gen(function* () {
    const sink = yield* EventSink;
    const now = yield* DateTime.now;
    const prefix = `history:${input.threadId}`;
    const itemBase = (id: string, ordinal: number, at: DateTime.Utc) => ({
      id: TurnItemId.make(`${prefix}:item:${id}`),
      threadId: input.threadId,
      runId: null,
      nodeId: null,
      providerThreadId: null,
      providerTurnId: null,
      nativeItemRef: null,
      parentItemId: null,
      ordinal,
      status: "completed" as const,
      title: null,
      startedAt: at,
      completedAt: at,
      updatedAt: at,
    });
    const itemEvent = (item: TurnItem): DomainEvent => ({
      id: EventId.make(`${item.id}:updated`),
      type: "turn-item.updated",
      threadId: input.threadId,
      occurredAt: item.updatedAt,
      payload: item,
    });

    const events: Array<DomainEvent> = [
      itemEvent({
        ...itemBase("notice", 0, now),
        type: "system_notice",
        message: input.notice,
      }),
    ];
    input.messages.forEach((message, index) => {
      const suffix = String(index).padStart(6, "0");
      const at = DateTime.makeUnsafe(message.at);
      if (message.role === "notice") {
        events.push(
          itemEvent({
            ...itemBase(suffix, index + 1, at),
            type: "system_notice",
            message: message.text,
          }),
        );
        return;
      }
      const messageId = MessageId.make(`${prefix}:message:${suffix}`);
      events.push(
        {
          id: EventId.make(`${messageId}:updated`),
          type: "message.updated",
          threadId: input.threadId,
          occurredAt: at,
          payload: {
            createdBy: message.role === "user" ? "user" : "agent",
            creationSource: "server",
            id: messageId,
            threadId: input.threadId,
            runId: null,
            nodeId: null,
            role: message.role,
            text: message.text,
            attachments: [],
            streaming: false,
            createdAt: at,
            updatedAt: at,
          },
        },
        itemEvent(
          message.role === "user"
            ? {
                ...itemBase(suffix, index + 1, at),
                createdBy: "user",
                creationSource: "server",
                type: "user_message",
                messageId,
                inputIntent: "turn_start",
                text: message.text,
                attachments: [],
              }
            : {
                ...itemBase(suffix, index + 1, at),
                type: "assistant_message",
                messageId,
                text: message.text,
                streaming: false,
              },
        ),
      );
    });

    yield* sink.write({ events });
  });
