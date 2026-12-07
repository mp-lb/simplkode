import {
  type DataExport,
  RepoError,
  type RepoImportPlan,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import type { ReposStore } from "./makeRepos.ts";
import { planRepoImport } from "./planRepoImport.ts";
import { repoImportProblems } from "./repoImportProblems.ts";

/**
 * Merges an export's repos into the app's (see `planRepoImport`), checking
 * them all first so a bad export changes nothing. With `dryRun` it only
 * says what would change.
 */
export const importRepos = (
  repos: ReposStore,
  input: {
    readonly data: DataExport;
    readonly prune: boolean;
    readonly dryRun: boolean;
  },
): Effect.Effect<RepoImportPlan, RepoError> =>
  Effect.gen(function* () {
    const problems = repoImportProblems(input.data.repos);
    if (problems.length > 0)
      return yield* new RepoError({
        reason: "invalid_import",
        message: `Nothing was imported. ${problems.join(" ")}`,
      });

    const changes = planRepoImport(
      yield* repos.get,
      input.data.repos,
      input.prune,
    );
    if (input.dryRun) return changes.plan;

    // Removals go first, so a removed repo's slug is free for an added one.
    for (const repo of changes.removals) yield* repos.remove(repo.id);
    for (const { repo, next } of changes.updates) {
      const { pinned, ...content } = next;
      yield* repos.update(repo.id, content);
      yield* repos.setPinned(repo.id, pinned);
    }
    for (const next of changes.adds) {
      const { pinned, ...content } = next;
      const repo = yield* repos.create(content);
      if (pinned) yield* repos.setPinned(repo.id, true);
    }
    return changes.plan;
  });
