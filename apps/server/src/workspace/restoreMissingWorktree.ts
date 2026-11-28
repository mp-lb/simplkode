// Stub for T3 Code's apps/server/src/workspace/restoreMissingWorktree.ts.
// T3 recreates a thread's git worktree when it has gone missing. Simplcode
// doesn't integrate with git, so threads never have worktrees to restore.
import type { Project, ProjectId, ThreadId } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

export class WorktreeRecreateError extends Schema.TaggedError<WorktreeRecreateError>()(
  "WorktreeRecreateError",
  {
    worktreePath: Schema.String,
    branch: Schema.String,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Could not recreate the worktree for branch '${this.branch}' at ${this.worktreePath}.`;
  }
}

export interface RecreatedWorktree {
  readonly project: Project;
  readonly worktreePath: string;
}

interface WorktreeThread {
  readonly id: ThreadId;
  readonly projectId: ProjectId;
  readonly worktreePath: string | null;
  readonly branch: string | null;
}

/** Restores a thread's missing worktree; there never is one, so it does nothing. */
export const makeRestoreMissingWorktree = Effect.succeed(
  (_thread: WorktreeThread): Effect.Effect<RecreatedWorktree | undefined, WorktreeRecreateError> =>
    Effect.succeed(undefined),
);

export class ThreadWorktreeRestore extends Context.Service<
  ThreadWorktreeRestore,
  {
    readonly restore: (thread: WorktreeThread) => Effect.Effect<void, WorktreeRecreateError>;
    /** A checkout this service recreated for the thread whose setup has not run yet. */
    readonly takeRecreated: (threadId: ThreadId) => Effect.Effect<RecreatedWorktree | undefined>;
  }
>()("t3/workspace/restoreMissingWorktree/ThreadWorktreeRestore") {}

export const layerThreadWorktreeRestore = Layer.succeed(ThreadWorktreeRestore, {
  restore: () => Effect.void,
  takeRecreated: () => Effect.succeed(undefined),
});
