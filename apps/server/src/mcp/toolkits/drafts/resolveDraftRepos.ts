import type { Repo, RepoId } from "@mp-lb/simplcode-app";
import { OrchestratorMcpFailure } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";

export interface ResolvedDraftRepos {
  readonly repoIds: ReadonlyArray<RepoId>;
  readonly slugs: ReadonlyArray<string>;
}

/**
 * Resolves repo slugs (ignoring case) against configured repos, keeping the
 * first occurrence of duplicates. Unknown slugs fail with a hint listing
 * configured repos.
 */
export const resolveDraftRepos = (
  requested: ReadonlyArray<string> | undefined,
  repos: ReadonlyArray<Repo>,
): Effect.Effect<ResolvedDraftRepos, OrchestratorMcpFailure> => {
  if (requested === undefined) {
    return Effect.succeed({ repoIds: [], slugs: [] });
  }

  const bySlug = new Map(repos.map((repo) => [repo.slug.toLowerCase(), repo]));
  const unknown: Array<string> = [];
  const seen = new Set<RepoId>();
  const matched: Array<Repo> = [];

  for (const slug of requested) {
    const repo = bySlug.get(slug.toLowerCase());
    if (repo === undefined) {
      unknown.push(slug);
      continue;
    }
    if (!seen.has(repo.id)) {
      seen.add(repo.id);
      matched.push(repo);
    }
  }

  if (unknown.length > 0) {
    const available = repos
      .map((repo) => repo.slug)
      .toSorted((a, b) => a.localeCompare(b));
    const hint =
      available.length === 0
        ? "No repos are configured."
        : `Configured repos: ${available.join(", ")}.`;
    return Effect.fail(
      new OrchestratorMcpFailure({
        code: "invalid_request",
        message: `Unknown repo(s): ${unknown.join(", ")}. ${hint}`,
      }),
    );
  }

  return Effect.succeed({
    repoIds: matched.map((repo) => repo.id),
    slugs: matched.map((repo) => repo.slug),
  });
};
