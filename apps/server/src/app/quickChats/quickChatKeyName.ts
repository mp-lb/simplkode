import type { QuickChatProviderId } from "@mp-lb/simplcode-app";

/** Where a provider's API key is kept in the server's secret store. */
export const quickChatKeyName = (provider: QuickChatProviderId) =>
  `quick-chat-key-${provider}`;
