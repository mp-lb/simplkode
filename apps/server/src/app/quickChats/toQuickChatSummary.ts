import type { QuickChat, QuickChatSummary } from "@mp-lb/simplcode-app";

/** A quick chat without its messages, for the list. */
export const toQuickChatSummary = ({
  messages: _messages,
  ...summary
}: QuickChat): QuickChatSummary => summary;
