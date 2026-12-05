import * as Schema from "effect/Schema";
import { Tag } from "./Tag.ts";

/** How many tags may be pinned: one for each number shortcut (1 to 9). */
export const MAX_PINNED_TAGS = 9;

/**
 * The tags the user pinned to the front of the tag filter, in their order.
 * Unlike other tags, a pinned tag stays even while no session has it.
 */
export const PinnedTags = Schema.Array(Tag).check(
  Schema.isMaxLength(MAX_PINNED_TAGS),
);
export type PinnedTags = typeof PinnedTags.Type;
