import { expandHomePath } from "@mp-lb/simplcode-provider-core/server/pathExpansion";
import * as Effect from "effect/Effect";
import * as Path from "effect/Path";

/**
 * The GEMINI_HOME this instance runs `agy` with: the `homePath` setting, else the user's own
 * `~/.gemini`, so MCP servers, plugins, skills and rules set up in Antigravity apply here too.
 */
export const resolveAntigravityHome = Effect.fn("resolveAntigravityHome")(function* (
  homePath: string,
  userHome: string,
): Effect.fn.Return<string, never, Path.Path> {
  const path = yield* Path.Path;
  const custom = homePath.trim();
  return custom.length > 0
    ? path.resolve(expandHomePath(custom, userHome))
    : path.resolve(path.join(userHome, ".gemini"));
});
