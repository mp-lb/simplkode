import * as Schema from "effect/Schema";
import { QuickChatModel } from "./QuickChatModel.ts";
import { QuickChatProviderId } from "./QuickChatProviderId.ts";

/** How a quick chat provider stands: whether it has a key, and its models. */
export const QuickChatProvider = Schema.Struct({
  id: QuickChatProviderId,
  name: Schema.String,
  /** Whether the user has saved a key for it. */
  hasKey: Schema.Boolean,
  /** Its models, once its key has listed them; empty without a key. */
  models: Schema.Array(QuickChatModel),
  /** Why its models couldn't be listed, such as a revoked key; null otherwise. */
  error: Schema.NullOr(Schema.String),
});
export type QuickChatProvider = typeof QuickChatProvider.Type;
