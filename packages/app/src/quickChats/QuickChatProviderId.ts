import * as Schema from "effect/Schema";

/**
 * A quick chat provider: a model API the user brings their own key for.
 * The same model can be offered by more than one (say, GPT through OpenAI
 * and through OpenRouter); each shows as its own choice.
 */
export const QuickChatProviderId = Schema.Literals([
  "openai",
  "anthropic",
  "openrouter",
]);
export type QuickChatProviderId = typeof QuickChatProviderId.Type;
