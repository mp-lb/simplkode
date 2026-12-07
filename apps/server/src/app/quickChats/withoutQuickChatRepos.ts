import type { RepoId } from "@mp-lb/simplcode-app";
import type { ModelChoice, Provider } from "@mp-lb/simplcode-sessions";
import { isQuickChatModel } from "./isQuickChatModel.ts";

/**
 * A new chat's setup as it may be saved: a quick chat has no repos and no
 * worktrees, whatever it was given, so none linger from before it was one.
 */
export const withoutQuickChatRepos = <
  A extends {
    readonly model: ModelChoice | null;
    readonly repoIds: ReadonlyArray<RepoId>;
    readonly worktrees: boolean;
  },
>(
  setup: A,
  providers: ReadonlyArray<Pick<Provider, "id" | "kind">>,
): A =>
  isQuickChatModel(setup.model, providers)
    ? { ...setup, repoIds: [], worktrees: false }
    : setup;
