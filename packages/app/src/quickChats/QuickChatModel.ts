import * as Schema from "effect/Schema";

/** A model a quick chat provider offers. */
export const QuickChatModel = Schema.Struct({
  /** The provider's id for it, as sent in requests. */
  id: Schema.String,
  /** Its name for people. */
  name: Schema.String,
});
export type QuickChatModel = typeof QuickChatModel.Type;
