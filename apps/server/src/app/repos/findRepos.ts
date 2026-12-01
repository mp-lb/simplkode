import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { FoundRepo, FoundRepos, Repo } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { expandHome } from "./expandHome.ts";
import { inspectRepoFolder } from "./inspectRepoFolder.ts";

/**
 * The folders in `folder` (the repos folder as set, such as `~/Work`) that
 * aren't among `repos`, each with the repo it would be added as or why it
 * can't be. Hidden folders are left out; a missing folder finds nothing.
 */
export const findRepos = (folder: string, repos: ReadonlyArray<Repo>) =>
  Effect.gen(function* () {
    const root = expandHome(folder);
    const entries = yield* Effect.promise(() =>
      readdir(root, { withFileTypes: true }).catch(() => null),
    );
    if (!entries)
      return { folder, exists: false, repos: [] } satisfies FoundRepos;

    const added = new Set(repos.map((repo) => expandHome(repo.localPath)));
    const slugs = new Set(repos.map((repo) => repo.slug.toLowerCase()));
    const base = folder.replace(/[/\\]+$/, "");

    const found = yield* Effect.forEach(
      entries
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
        .filter((entry) => !added.has(join(root, entry.name))),
      (entry): Effect.Effect<FoundRepo> => {
        if (slugs.has(entry.name.toLowerCase()))
          return Effect.succeed({
            name: entry.name,
            repo: null,
            problem: `Another repo has the slug ${entry.name}.`,
          });
        return inspectRepoFolder(
          entry.name,
          join(root, entry.name),
          `${base}/${entry.name}`,
        );
      },
      { concurrency: 8 },
    );

    return {
      folder,
      exists: true,
      repos: found.sort((a, b) => a.name.localeCompare(b.name)),
    } satisfies FoundRepos;
  });
