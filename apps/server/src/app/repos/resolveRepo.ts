import { mergeRepoConfig, type Repo } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { readRepoConfig } from "./readRepoConfig.ts";

/**
 * Reads `<repo.localPath>/.simplcode/config.yaml` off disk and merges it under
 * `repo`'s app settings (app settings take priority). Missing or invalid files
 * leave `repo` unchanged; an invalid file logs a warning.
 */
export const resolveRepo = (repo: Repo): Effect.Effect<Repo> =>
  Effect.gen(function* () {
    const status = yield* readRepoConfig(repo.localPath);
    if (status._tag === "loaded") return mergeRepoConfig(repo, status.config);
    if (status._tag === "invalid") {
      yield* Effect.logWarning(
        "Ignoring invalid repo .simplcode/config.yaml",
        {
          slug: repo.slug,
          localPath: repo.localPath,
          reason: status.message,
        },
      );
    }
    return repo;
  });
