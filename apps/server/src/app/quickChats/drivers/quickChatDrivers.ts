import type { QuickChatProviderId } from "@mp-lb/simplcode-app";
import { anthropicDriver } from "./anthropicDriver.ts";
import { openAiDriver } from "./openAiDriver.ts";
import { openRouterDriver } from "./openRouterDriver.ts";
import type { QuickChatDriver } from "./QuickChatDriver.ts";

/** Every quick chat provider's driver, in the order the app lists them. */
export const quickChatDrivers: Record<QuickChatProviderId, QuickChatDriver> = {
  openai: openAiDriver,
  anthropic: anthropicDriver,
  openrouter: openRouterDriver,
};
