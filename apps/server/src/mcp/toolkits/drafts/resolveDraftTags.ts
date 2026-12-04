import { tagPattern } from "@mp-lb/simplcode-app";
import { OrchestratorMcpFailure } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";

/**
 * Validates and normalizes draft tags against `tagPattern` and existing tags
 * in use (preserving existing casing and deduplicating ignoring case).
 */
export const resolveDraftTags = (
  requested: ReadonlyArray<string> | undefined,
  tagsInUse: ReadonlyArray<string>,
): Effect.Effect<ReadonlyArray<string>, OrchestratorMcpFailure> => {
  if (requested === undefined) {
    return Effect.succeed([]);
  }

  const known = new Map(tagsInUse.map((tag) => [tag.toLowerCase(), tag]));
  const resolved = new Map<string, string>();
  const invalid: Array<string> = [];

  for (const raw of requested) {
    const cleaned = raw.trim().replace(/^#/u, "");
    if (!tagPattern.test(cleaned)) {
      invalid.push(raw);
      continue;
    }
    const key = cleaned.toLowerCase();
    if (!resolved.has(key)) {
      resolved.set(key, known.get(key) ?? cleaned);
    }
  }

  if (invalid.length > 0) {
    return Effect.fail(
      new OrchestratorMcpFailure({
        code: "invalid_request",
        message: `Invalid tag(s): ${invalid.join(", ")}. Tags may only contain letters, numbers, underscores and hyphens.`,
      }),
    );
  }

  return Effect.succeed([...resolved.values()]);
};
