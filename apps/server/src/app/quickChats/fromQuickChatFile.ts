import type { QuickChat } from "@mp-lb/simplcode-app";
import type { QuickChatFile } from "./QuickChatFile.ts";

/**
 * A stored quick chat, loaded. An answer that was still arriving when the
 * server stopped counts as stopped, with what had arrived.
 */
export const fromQuickChatFile = ({
  version: _version,
  ...chat
}: QuickChatFile): QuickChat => ({
  ...chat,
  answering: false,
  messages: chat.messages.map((message) =>
    message.status === "streaming"
      ? { ...message, status: "stopped" as const }
      : message,
  ),
});
