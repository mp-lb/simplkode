import * as Schema from "effect/Schema";
import { TokenCounts } from "./TokenCounts.ts";

/**
 * Tokens every agent on this machine used: today (since local midnight), and
 * over the last 7 and 30 days, today included.
 */
export const TokenUsage = Schema.Struct({
  today: TokenCounts,
  week: TokenCounts,
  month: TokenCounts,
});
export type TokenUsage = typeof TokenUsage.Type;
