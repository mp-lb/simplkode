import {
  WorktreeError,
  type PreparedRepos,
  type Repo,
  type RepoId,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { createRepoWorktree } from "../worktrees/createRepoWorktree.ts";
import { newWorktreeName } from "./newWorktreeName.ts";
import { repoInstructions } from "./repoInstructions.ts";
import type { RepoPlace } from "./RepoPlace.ts";

/**
 * Gets `repoIds` ready for a new session: with `worktrees`, a new worktree
 * of each, all on one new branch name; otherwise their checkouts. Fails if
 * a repo is gone or a worktree can't be made; worktrees made before that
 * stay, and show in the repo's worktrees.
 */
export const prepareSessionRepos = (input: {
  readonly repos: ReadonlyArray<Repo>;
  readonly repoIds: ReadonlyArray<RepoId>;
  readonly worktrees: boolean;
  readonly worktreesFolder: string;
}) =>
  Effect.gen(function* () {
    const name = newWorktreeName();
    const places: Array<RepoPlace & { readonly id: RepoId }> = [];

    for (const id of new Set(input.repoIds)) {
      const repo = input.repos.find((r) => r.id === id);
      if (!repo)
        return yield* new WorktreeError({
          reason: "not_found",
          message: "One of the chat's repos no longer exists.",
        });
      const worktree = input.worktrees
        ? yield* createRepoWorktree(repo, name, input.worktreesFolder)
        : null;
      places.push({
        id,
        slug: repo.slug,
        remoteUrl: repo.remoteUrl,
        checkout: expandHome(repo.localPath),
        worktree: worktree && { path: worktree.path, branch: name },
      });
    }

    return {
      repos: places.map((place) => ({
        id: place.id,
        worktree: place.worktree?.path ?? null,
      })),
      instructions: places.length > 0 ? repoInstructions(places) : "",
    } satisfies PreparedRepos;
  });
