import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import { acpContentBlockDisplayText } from "../../runtimeModel.ts";
import { acpIsMonitorChatter } from "../wakes.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionWakes } from "./wakes.ts";

/** Recording the history a loaded session replays. */
export const makeAcpSessionHistory = (
  ctx: AcpSessionInput & AcpSessionIds & AcpSessionState & AcpSessionWakes,
) => {
  const {
    activeSessionId,
    applyLateBackgroundMutation,
    flavor,
    input,
    loadingSessionId,
    providerMessageId,
    snapshot,
  } = ctx;
  const appendLoadedHistory =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (
      notification: EffectAcpSchema.SessionNotification,
      role: "user" | "assistant" | "thought",
      text: string,
      replace = false,
    ) {
      if (text.length === 0 && !replace) return;
      const now = yield* DateTime.now;
      yield* Ref.update(snapshot, (current) => {
        const update = notification.update;
        const sourceMessageId =
          (update.sessionUpdate === "user_message_chunk" ||
            update.sessionUpdate === "agent_message_chunk" ||
            update.sessionUpdate === "agent_thought_chunk" ||
            update.sessionUpdate === "user_message" ||
            update.sessionUpdate === "agent_message" ||
            update.sessionUpdate === "agent_thought") &&
          update.messageId
            ? update.messageId
            : null;
        const startsNew =
          current.loadingRole !== role ||
          (sourceMessageId !== null && current.loadingMessageId !== sourceMessageId);
        const loadingIndex = startsNew ? current.loadingIndex + 1 : current.loadingIndex;
        const nativeItemId =
          sourceMessageId === null
            ? `${notification.sessionId}:history:${role}:${loadingIndex}`
            : `${notification.sessionId}:history:${role}:message:${sourceMessageId}`;
        const messageId = providerMessageId(nativeItemId);
        const key = String(messageId);
        const previous = current.messages.get(key);
        if (previous === undefined) current.order.push(key);
        current.messages.set(key, {
          createdBy: previous?.createdBy ?? (role === "user" ? "user" : "agent"),
          creationSource: previous?.creationSource ?? "provider",
          id: messageId,
          threadId: input.threadId,
          runId: null,
          nodeId: null,
          role: role === "user" ? "user" : "assistant",
          text: replace ? text : `${previous?.text ?? ""}${text}`,
          attachments: [],
          streaming: false,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        });
        return {
          ...current,
          reasoningIds:
            role === "thought" && !current.reasoningIds.has(messageId)
              ? new Set(current.reasoningIds).add(messageId)
              : current.reasoningIds,
          loadingRole: role,
          loadingMessageId: sourceMessageId ?? (startsNew ? null : current.loadingMessageId),
          loadingIndex,
        };
      });
    });

  const recordLoadedHistory = Effect.fnUntraced(function* (
    notification: EffectAcpSchema.SessionNotification,
    live: boolean,
  ) {
    const update = notification.update;
    if (
      notification.sessionId !==
      ((yield* Ref.get(loadingSessionId)) ?? (yield* Ref.get(activeSessionId)))
    )
      return;
    if (
      update.sessionUpdate === "user_message_chunk" ||
      update.sessionUpdate === "agent_message_chunk" ||
      update.sessionUpdate === "agent_thought_chunk"
    ) {
      const text = acpContentBlockDisplayText(update.content);
      if (text === undefined) return;
      const lateBackgroundMutations =
        update.content.type === "text"
          ? (flavor.extractBackgroundToolMutation?.(text) ?? [])
          : [];
      if (live) {
        for (const lateBackgroundMutation of lateBackgroundMutations) {
          yield* applyLateBackgroundMutation(notification.sessionId, lateBackgroundMutation);
        }
      }
      if (lateBackgroundMutations.length === 0 && !acpIsMonitorChatter(text)) {
        yield* appendLoadedHistory(
          notification,
          update.sessionUpdate === "user_message_chunk"
            ? "user"
            : update.sessionUpdate === "agent_thought_chunk"
              ? "thought"
              : "assistant",
          text,
        );
      }
    } else if (
      update.sessionUpdate === "user_message" ||
      update.sessionUpdate === "agent_message" ||
      update.sessionUpdate === "agent_thought"
    ) {
      if (update.content === undefined) return;
      const text = (update.content ?? [])
        .flatMap((content) => {
          const display = acpContentBlockDisplayText(content);
          return display === undefined ? [] : [display];
        })
        .join("\n");
      yield* appendLoadedHistory(
        notification,
        update.sessionUpdate === "user_message"
          ? "user"
          : update.sessionUpdate === "agent_thought"
            ? "thought"
            : "assistant",
        text,
        true,
      );
    } else if (
      update.sessionUpdate === "tool_call" ||
      update.sessionUpdate === "tool_call_update" ||
      update.sessionUpdate === "plan" ||
      update.sessionUpdate === "plan_update" ||
      update.sessionUpdate === "plan_removed"
    ) {
      yield* Ref.update(snapshot, (current) => ({
        ...current,
        loadingRole: null,
        loadingMessageId: null,
      }));
    }
  });
  return { appendLoadedHistory, recordLoadedHistory };
};

export type AcpSessionHistory = ReturnType<typeof makeAcpSessionHistory>;
