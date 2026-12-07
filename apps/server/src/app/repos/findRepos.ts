import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { FoundRepo, FoundRepos, Repo } from "@mp-lb/simplkode-app";
import { checkoutKind } from "@mp-lb/simplkode-git";
import * as Effect from "effect/Effect";
import { expandHome } from "./expandHome.ts";
import { inspectRepoFolder } from "./inspectRepoFolder.ts";
import { readRepoConfig } from "./readRepoConfig.ts";

/**
 * The folders in `folder` (the repos folder as set, such as `~/Work`) that
 * aren't among `repos`, each with the repo it would be added as or why it
 * can't be. Hidden folders and folders that have neither Git nor a
 * `.simplkode/config.yaml` are left out; a missing folder finds nothing.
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

    const candidates = entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .filter((entry) => !added.has(join(root, entry.name)));
    const repoFolders = yield* Effect.filter(
      candidates,
      (entry) =>
        Effect.gen(function* () {
          const fullPath = join(root, entry.name);
          const kind = yield* checkoutKind(fullPath);
          if (kind !== "none") return true;
          const config = yield* readRepoConfig(fullPath);
          return config._tag !== "missing";
        }),
      { concurrency: 8 },
    );

    const found = yield* Effect.forEach(
      repoFolders,
      (entry): Effect.Effect<FoundRepo> =>
        Effect.gen(function* () {
          const inspected = yield* inspectRepoFolder(
            entry.name,
            join(root, entry.name),
            `${base}/${entry.name}`,
          );
          if (
            inspected.repo !== null &&
            slugs.has(inspected.repo.slug.toLowerCase())
          ) {
            return {
              name: entry.name,
              repo: null,
              problem: `Another repo has the slug ${inspected.repo.slug}.`,
            };
          }
          return inspected;
        }),
      { concurrency: 8 },
    );

    return {
      folder,
      exists: true,
      repos: found.sort((a, b) => a.name.localeCompare(b.name)),
    } satisfies FoundRepos;
  });
