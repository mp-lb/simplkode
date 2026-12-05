import type { FileMatch } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { listFolderEntries } from "./listFolderEntries.ts";
import { scoreFileMatch } from "./scoreFileMatch.ts";

const DEFAULT_LIMIT = 40;
const MAX_LIMIT = 100;

/**
 * Searches files and directories across `folders` matching `query`, returning
 * the highest-ranked matches up to `limit`.
 */
export const searchFiles = (input: {
  readonly folders: ReadonlyArray<string>;
  readonly query: string;
  readonly limit?: number | undefined;
}): Effect.Effect<Array<FileMatch>> =>
  Effect.promise(async () => {
    const folders = [...new Set(input.folders.filter((f) => f.trim() !== ""))];
    if (folders.length === 0) return [];

    const limit = Math.max(
      1,
      Math.min(MAX_LIMIT, Math.floor(input.limit ?? DEFAULT_LIMIT)),
    );

    const listings = await Promise.all(
      folders.map(async (folder) => ({
        folder,
        entries: await listFolderEntries(expandHome(folder)),
      })),
    );

    const scored: Array<{ readonly match: FileMatch; readonly score: number }> =
      [];

    for (const { folder, entries } of listings) {
      for (const entry of entries) {
        const score = scoreFileMatch(entry, input.query);
        if (score === null) continue;
        scored.push({
          match: { folder, path: entry.path, kind: entry.kind },
          score,
        });
      }
    }

    scored.sort(
      (a, b) =>
        b.score - a.score ||
        a.match.path.length - b.match.path.length ||
        a.match.path.localeCompare(b.match.path),
    );

    return scored.slice(0, limit).map((item) => item.match);
  });
