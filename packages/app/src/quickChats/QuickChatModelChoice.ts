import * as Schema from "effect/Schema";
import { QuickChatProviderId } from "./QuickChatProviderId.ts";

/** A model, and the provider it's asked through. */
export const QuickChatModelChoice = Schema.Struct({
  provider: QuickChatProviderId,
  model: Schema.String,
});
export type QuickChatModelChoice = typeof QuickChatModelChoice.Type;
