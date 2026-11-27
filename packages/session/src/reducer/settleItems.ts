import type { SessionItem } from "../schemas/sessionItemSchema";

/**
 * Closes out items left open when a turn ends: streaming text stops, and a
 * tool that never reported a result is marked failed.
 */
export const settleItems = (items: SessionItem[]): SessionItem[] =>
  items.map((item) => {
    if (item.kind === "assistant_message" && item.streaming)
      return { ...item, streaming: false };
    if (item.kind === "tool_call" && item.status === "running")
      return { ...item, status: "failed" };
    return item;
  });
