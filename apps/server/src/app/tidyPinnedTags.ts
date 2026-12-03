import { MAX_PINNED_TAGS } from "@mp-lb/simplcode-app";

/** Pinned tags as stored: the first of any duplicates, and no more than fit. */
export const tidyPinnedTags = (tags: ReadonlyArray<string>) =>
  [...new Set(tags)].slice(0, MAX_PINNED_TAGS);
