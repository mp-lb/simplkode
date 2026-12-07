import { realpath } from "node:fs/promises";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";

/**
 * A folder setting (such as `~/Documents/simplkode/worktrees`) as the real
 * absolute path Git reports, with symlinks resolved when it exists.
 */
export const resolveFolder = (folder: string) =>
  Effect.promise(() => {
    const path = expandHome(folder);
    return realpath(path).catch(() => path);
  });
