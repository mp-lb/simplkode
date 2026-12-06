import type { GitRepoResult } from "@mp-lb/simplcode-app";
import type { GitPlace } from "./GitPlace.ts";

/** A git action's result in a place. */
export const placeResult = (
  { repo, worktree }: GitPlace,
  outcome: Pick<GitRepoResult, "status" | "branch" | "message">,
): GitRepoResult => ({
  repoId: repo.id,
  slug: repo.slug,
  worktree,
  ...outcome,
});
