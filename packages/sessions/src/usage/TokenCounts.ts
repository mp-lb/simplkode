import * as Schema from "effect/Schema";

/**
 * Tokens agents used over some time. Input counts everything sent to the
 * model, cache reads included; output counts what it generated, reasoning
 * included.
 */
export const TokenCounts = Schema.Struct({
  inputTokens: Schema.Number,
  outputTokens: Schema.Number,
});
export type TokenCounts = typeof TokenCounts.Type;
