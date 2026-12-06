import type { QuickChatProviderId } from "@mp-lb/simplcode-app"

/** Where each quick chat provider's API keys are made. */
export const quickChatKeyPages: Record<QuickChatProviderId, string> = {
  openai: "https://platform.openai.com/api-keys",
  anthropic: "https://platform.claude.com/settings/keys",
  openrouter: "https://openrouter.ai/settings/keys",
}
