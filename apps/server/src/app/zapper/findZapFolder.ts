import { access, stat } from "node:fs/promises";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";

/**
 * Resolves a repo's working folder (its worktree if the session uses one,
 * otherwise its checkout) and returns it if it's a directory with a `zap.yaml`
 * or `zap.yml` file, or null otherwise.
 */
export const findZapFolder = (
  localPath: string,
  worktree: string | null,
): Effect.Effect<string | null> =>
  Effect.promise(async () => {
    const folder = expandHome(worktree ?? localPath);
    try {
      const info = await stat(folder);
      if (!info.isDirectory()) return null;
      await access(join(folder, "zap.yaml")).catch(() =>
        access(join(folder, "zap.yml")),
      );
      return folder;
    } catch {
      return null;
    }
  });
