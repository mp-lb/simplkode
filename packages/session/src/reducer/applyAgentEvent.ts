import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";
import type { Session } from "../schemas/sessionSchema";
import type { SessionItem } from "../schemas/sessionItemSchema";
import type { AppliedEvent } from "./AppliedEvent";
import type { ReducerContext } from "./ReducerContext";
import { endTurn } from "./endTurn";
import { upsertItem } from "./upsertItem";

/** Folds one provider event into a session's state. Pure. */
export const applyAgentEvent = (
  session: Session,
  event: AgentEvent,
  context: ReducerContext,
): AppliedEvent => {
  const touched = { ...session, updatedAt: context.now };

  const withItem = (item: SessionItem): AppliedEvent => ({
    session: { ...touched, items: upsertItem(session.items, item) },
    changedItems: [item],
  });

  const find = (id: string) => session.items.find((item) => item.id === id);

  switch (event.type) {
    case "session_ended":
      return { session, changedItems: [] };

    case "session_started":
      return {
        session: { ...touched, providerSessionId: event.providerSessionId },
        changedItems: [],
      };

    case "text_delta": {
      const existing = find(event.messageId);

      const text =
        existing?.kind === "assistant_message"
          ? existing.text + event.text
          : event.text;

      return withItem({
        kind: "assistant_message",
        id: event.messageId,
        text,
        streaming: true,
      });
    }

    case "message_completed":
      if (!event.text && !find(event.messageId))
        return { session, changedItems: [] };
      return withItem({
        kind: "assistant_message",
        id: event.messageId,
        text: event.text,
        streaming: false,
      });

    case "tool_started":
      return withItem({
        kind: "tool_call",
        id: event.toolCallId,
        name: event.name,
        input: event.input,
        output: null,
        status: "running",
      });

    case "tool_completed": {
      const existing = find(event.toolCallId);
      if (existing?.kind !== "tool_call") return { session, changedItems: [] };
      return withItem({
        ...existing,
        output: event.output,
        status: event.isError ? "failed" : "completed",
      });
    }

    case "turn_completed":
      return endTurn(session, touched, event, context);

    case "turn_failed":
      return endTurn(session, touched, event, context);
  }
};
