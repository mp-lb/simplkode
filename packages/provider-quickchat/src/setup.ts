// The quick chat providers' integrations, for the integration center (see integration-core).
import { anthropicApi } from "./api/anthropicApi.ts";
import { openAiApi } from "./api/openAiApi.ts";
import { openRouterApi } from "./api/openRouterApi.ts";
import { makeQuickChatIntegration } from "./setup/makeQuickChatIntegration.ts";

export const openAiIntegration = makeQuickChatIntegration("openai", openAiApi);
export const anthropicIntegration = makeQuickChatIntegration(
  "anthropic",
  anthropicApi,
);
export const openRouterIntegration = makeQuickChatIntegration(
  "openrouter",
  openRouterApi,
);
