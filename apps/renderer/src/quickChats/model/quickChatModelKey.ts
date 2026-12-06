import type { QuickChatModelChoice } from "@mp-lb/simplcode-app"

/** A stable key for a quick chat model choice. */
export const quickChatModelKey = (choice: QuickChatModelChoice) =>
  `${choice.provider}:${choice.model}`
