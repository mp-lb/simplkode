import * as Schema from "effect/Schema";
import { isSingleEmoji } from "./isSingleEmoji.ts";

/**
 * A repo's emoji, shown beside its slug: exactly one emoji (skin tones, ZWJ
 * sequences, flags and keycaps count as one), or empty for none.
 */
export const RepoEmoji = Schema.String.check(
  Schema.makeFilter((value) =>
    value === "" || (value === value.trim() && isSingleEmoji(value))
      ? undefined
      : "expected a single emoji, or empty for none",
  ),
);
export type RepoEmoji = typeof RepoEmoji.Type;
