import type { QuickChatMessage } from "@mp-lb/simplcode-app";
import type { QuickChatTurn } from "./drivers/QuickChatTurn.ts";

/**
 * The conversation to send a provider: every question, and every answer
 * that has text. Failed and empty answers are left out, so a question asked
 * again isn't confused by them.
 */
export const toQuickChatTurns = (
  messages: ReadonlyArray<QuickChatMessage>,
): QuickChatTurn[] =>
  messages
    .filter(
      (message) =>
        message.role === "user" ||
        (message.status !== "failed" && message.text !== ""),
    )
    .map((message) => ({ role: message.role, text: message.text }));
