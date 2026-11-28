// Stub for T3 Code's apps/server/src/vcs/GitVcsDriver.ts.
// Simplcode runs agents in plain folders and doesn't integrate with git: no
// folder has branches or worktrees, and running git throws
// SimplcodeUnsupportedError.
import {
  partlyUnsupported,
  type UnsupportedMembers,
} from "@mp-lb/simplcode-shared/simplcodeUnsupported";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

/** Whether a status read waits for its fetch; nothing fetches here. */
export const AwaitStatusFetch = Context.Reference<boolean>("t3/vcs/AwaitStatusFetch", {
  defaultValue: () => false,
});

/** Progress callbacks for creating a worktree; none ever is created here. */
export interface CreateWorktreeProgress {
  readonly onWorktreeClaimed?: (path: string) => Effect.Effect<void, never>;
  readonly onCheckoutProgress?: (input: {
    percent: number;
    completed: number;
    total: number;
  }) => Effect.Effect<void, never>;
  readonly onSubmodulesStarted?: () => Effect.Effect<void, never>;
  readonly onSubmodulesDisabled?: (input: {
    source: "settings" | "t3.json";
  }) => Effect.Effect<void, never>;
  readonly onSubmoduleLine?: (line: string) => Effect.Effect<void, never>;
  readonly onSubmodulesFinished?: (input: {
    ok: boolean;
    detail: string | null;
  }) => Effect.Effect<void, never>;
}

const members = {
  resolveBranchName: (_cwd: string, _refName: string): Effect.Effect<string | null> =>
    Effect.succeed(null),
  resolveDefaultBranchName: (_cwd: string, _remoteName: string): Effect.Effect<string | null> =>
    Effect.succeed(null),
  listWorktreePaths: (_cwd: string): Effect.Effect<string[]> => Effect.succeed([]),
};

type Refused = "execute" | "readConfigValue" | "createWorktree" | "pullCurrentBranch";

export class GitVcsDriver extends Context.Service<
  GitVcsDriver,
  typeof members & UnsupportedMembers<Refused>
>()("t3/vcs/GitVcsDriver") {}

export const layer = Layer.succeed(
  GitVcsDriver,
  partlyUnsupported<typeof members, Refused>("apps/server/src/vcs/GitVcsDriver.ts", "GitVcsDriver", members),
);
