import {
  GitCallError,
  type GitTarget,
  type Repo,
  type SessionLabels,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { sessionRepoEntries } from "../sessionRepos/sessionRepoEntries.ts";
import type { GitPlace } from "./GitPlace.ts";

/**
 * The folders a git call works in: each picked repo of a session where the
 * session uses it, or every repo's own checkout (or just the picked ones). Fails as `not_found` when
 * a picked repo isn't the session's.
 */
export const resolveGitPlaces = (
  target: GitTarget,
  labels: ReadonlyArray<SessionLabels>,
  repos: ReadonlyArray<Repo>,
): Effect.Effect<ReadonlyArray<GitPlace>, GitCallError> => {
  if (target._tag === "all") {
    const { repoIds } = target;
    return Effect.succeed(
      repos
        .filter((repo) => repoIds === undefined || repoIds.includes(repo.id))
        .map((repo) => ({
          repo,
          folder: expandHome(repo.localPath),
          worktree: false,
        })),
    );
  }

  const entries = sessionRepoEntries(target.sessionId, labels, repos);
  const missing = target.repoIds.some(
    (id) => !entries.some((entry) => entry.repo.id === id),
  );
  if (missing)
    return Effect.fail(
      new GitCallError({
        reason: "not_found",
        message: "That repo is not part of this chat.",
      }),
    );

  return Effect.succeed(
    entries
      .filter((entry) => target.repoIds.includes(entry.repo.id))
      .map(({ repo, link }) => ({
        repo,
        folder: expandHome(link.worktree ?? repo.localPath),
        worktree: link.worktree !== null,
      })),
  );
};
