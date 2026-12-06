import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/** A quick chat provider's settings: only whether it's on. Its API key lives in the host's credential store. */
export const QuickChatSettings = Schema.Struct({
  enabled: Schema.Boolean.pipe(
    Schema.withDecodingDefault(Effect.succeed(true)),
  ),
});
export type QuickChatSettings = typeof QuickChatSettings.Type;
