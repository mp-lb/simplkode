import * as Effect from "effect/Effect";
import { currentPlatform } from "./currentPlatform.ts";
import { platformNames, type Platform } from "./Platform.ts";
import { SystemError } from "./SystemError.ts";

/**
 * Picks this platform's way of doing something. A platform left out (or one
 * simplkode doesn't support at all) fails as `unsupported_platform`, saying
 * what couldn't be done, so callers fail gracefully instead of guessing.
 */
export const perPlatform = <A>(
  what: string,
  ways: Partial<Record<Platform, A>>,
): Effect.Effect<A, SystemError> => {
  const platform = currentPlatform();
  const way = platform === null ? undefined : ways[platform];
  return way === undefined
    ? Effect.fail(
        new SystemError({
          reason: "unsupported_platform",
          message: `simplkode can't ${what} on ${platform === null ? process.platform : platformNames[platform]} yet.`,
        }),
      )
    : Effect.succeed(way);
};
