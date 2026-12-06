import {
  mergeRepoConfig,
  toRepoFileConfig,
  type Repo,
  type RepoError,
  type RepoFileConfig,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { readRepoConfig } from "./readRepoConfig.ts";
import { writeRepoConfig } from "./writeRepoConfig.ts";

/**
 * Flushes `repo`'s settings out to `<repo.localPath>/.simplcode/config.yaml`,
 * without committing. Any existing valid repo config is read first so fields
 * not set in the app are preserved; `overrides`, if given, take top priority.
 */
export const flushRepoConfig = (
  repo: Repo,
  overrides?: Partial<RepoFileConfig>,
): Effect.Effect<string, RepoError> =>
  Effect.gen(function* () {
    const existing = yield* readRepoConfig(repo.localPath);
    const merged = mergeRepoConfig(
      repo,
      existing._tag === "loaded" ? existing.config : null,
    );
    const effective = {
      slug: overrides?.slug ?? merged.slug,
      type: overrides?.type ?? merged.type,
      remote: overrides?.remote !== undefined ? overrides.remote : merged.remote,
      emoji: overrides?.emoji ?? merged.emoji,
      description: overrides?.description ?? merged.description,
      tags: overrides?.tags ?? merged.tags,
      setupCommand: overrides?.setupCommand ?? merged.setupCommand,
    };
    return yield* writeRepoConfig(repo.localPath, toRepoFileConfig(effective));
  });
