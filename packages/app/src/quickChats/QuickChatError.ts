import * as Schema from "effect/Schema";

/**
 * Why a quick chat call failed:
 * - `not_found`: no chat has that id;
 * - `no_key`: the provider has no key saved;
 * - `invalid_key`: the provider turned the key down;
 * - `failed`: anything else, with its message.
 */
export class QuickChatError extends Schema.TaggedError<QuickChatError>()(
  "QuickChatError",
  {
    reason: Schema.Literals(["not_found", "no_key", "invalid_key", "failed"]),
    message: Schema.String,
  },
) {}
