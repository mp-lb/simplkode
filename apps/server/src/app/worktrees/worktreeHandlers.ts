import {
  repoTypeTraits,
  WorktreeError,
  type Repo,
  type RepoId,
} from "@mp-lb/simplcode-app";
import { openFolder } from "@mp-lb/simplcode-system";
import * as Effect from "effect/Effect";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { ResolvedReposStore } from "../repos/makeResolvedRepos.ts";
import { createRepoWorktree } from "./createRepoWorktree.ts";
import { findRepoWorktree } from "./findRepoWorktree.ts";
import { listRepoWorktrees } from "./listRepoWorktrees.ts";
import { removeRepoWorktree } from "./removeRepoWorktree.ts";

/** The worktree calls, each for one of the user's repos. */
export const worktreeHandlers = (deps: {
  readonly resolvedRepos: ResolvedReposStore;
  readonly settings: AppSettingsStore;
}) => {
  /**
   * Runs `use` with the repo `repoId` and the worktrees folder, if it's a
   * repo that can have worktrees.
   */
  const withRepo = <A, E>(
    repoId: string,
    use: (repo: Repo, worktreesFolder: string) => Effect.Effect<A, E>,
  ) =>
    Effect.gen(function* () {
      const repo = (yield* deps.resolvedRepos.refresh([repoId as RepoId])).find(
        (r) => r.id === repoId,
      );
      if (!repo)
        return yield* new WorktreeError({
          reason: "not_found",
          message: "That repo no longer exists.",
        });
      if (!repoTypeTraits[repo.type].worktrees)
        return yield* new WorktreeError({
          reason: "unsupported",
          message: `${repo.slug} can't have worktrees.`,
        });
      const { worktreesFolder } = yield* deps.settings.get;
      return yield* use(repo, worktreesFolder);
    });

  return {
    worktrees: ({ repoId }: { readonly repoId: string }) =>
      withRepo(repoId, listRepoWorktrees),
    createWorktree: ({
      repoId,
      name,
    }: {
      readonly repoId: string;
      readonly name: string;
    }) =>
      withRepo(repoId, (repo, folder) =>
        createRepoWorktree(repo, name, folder),
      ),
    removeWorktree: ({
      repoId,
      path,
      force,
    }: {
      readonly repoId: string;
      readonly path: string;
      readonly force: boolean;
    }) =>
      withRepo(repoId, (repo, folder) =>
        removeRepoWorktree(repo, path, force, folder),
      ),
    // Only a folder Git lists as one of the repo's worktrees is opened.
    openWorktree: ({
      repoId,
      path,
    }: {
      readonly repoId: string;
      readonly path: string;
    }) =>
      withRepo(repoId, (repo, folder) =>
        findRepoWorktree(repo, path, folder).pipe(
          // Not being able to open it isn't worth an error.
          Effect.flatMap((worktree) =>
            Effect.ignore(openFolder(worktree.path)),
          ),
        ),
      ),
  };
};
