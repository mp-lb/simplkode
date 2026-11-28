// Stub for T3 Code's apps/server/src/project/worktreeContainer.ts.
// It recognises folders that only hold a git repository's worktrees. Simplcode
// doesn't integrate with git, so no folder is one.
import * as Effect from "effect/Effect";

export const makeIsWorktreeContainer = Effect.succeed(
  (_workspaceRoot: string): Effect.Effect<boolean> => Effect.succeed(false),
);
