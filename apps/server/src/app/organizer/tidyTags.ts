import { tagPattern } from "@mp-lb/simplkode-app";

/** How many tags the organizer may give one session. */
const MAX_TAGS = 5;

/**
 * The tags the organizer may add: valid tags only (spaces become hyphens),
 * each once ignoring case, written as `inUse` writes them when it has them.
 */
export function tidyTags(
  raw: ReadonlyArray<string>,
  inUse: ReadonlyArray<string>,
): Array<string> {
  const known = new Map(inUse.map((tag) => [tag.toLowerCase(), tag]));
  const tags = new Map<string, string>();
  for (const candidate of raw) {
    const tag = candidate.trim().replace(/^#/u, "").replace(/\s+/gu, "-");
    if (!tagPattern.test(tag)) continue;
    const key = tag.toLowerCase();
    if (!tags.has(key)) tags.set(key, known.get(key) ?? tag);
  }
  return [...tags.values()].slice(0, MAX_TAGS);
}
