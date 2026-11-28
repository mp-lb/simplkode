// Stub for T3 Code's apps/server/src/git/GitWorkflowService.ts.
// Simplcode runs agents in plain folders and doesn't integrate with git: every
// folder reads as "not a repository", so the engine never reaches the calls
// that change a repository, and those throw SimplcodeUnsupportedError.
import {
  partlyUnsupported,
  type UnsupportedMembers,
} from "@mp-lb/simplcode-shared/simplcodeUnsupported";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

const members = {
  repositoryRoot: (_cwd: string): Effect.Effect<string | null> => Effect.succeed(null),
  currentBranch: (_cwd: string): Effect.Effect<string | null> => Effect.succeed(null),
  hasCommit: (_input: { readonly cwd: string; readonly refName: string }): Effect.Effect<boolean> =>
    Effect.succeed(false),
  hasRefNamed: (_input: { readonly cwd: string; readonly refName: string }): Effect.Effect<boolean> =>
    Effect.succeed(false),
  listLocalBranchNames: (_cwd: string): Effect.Effect<string[]> => Effect.succeed([]),
  resolveDefaultBranchName: (_cwd: string, _remoteName: string): Effect.Effect<string | null> =>
    Effect.succeed(null),
  invalidateLocalStatus: (_cwd: string): Effect.Effect<void> => Effect.void,
  pruneWorktrees: (_input: { readonly cwd: string }): Effect.Effect<void> => Effect.void,
};

type Refused =
  | "resolvePrimaryRemoteName"
  | "createWorktree" | "deleteLocalBranch" | "fetchWorktreeBaseCommit" | "localStatus" | "removeWorktree" | "renameBranch" | "resolveRemoteTrackingCommit" | "resolveWorktreeBaseRemote";

export class GitWorkflowService extends Context.Service<
  GitWorkflowService,
  typeof members & UnsupportedMembers<Refused>
>()("t3/git/GitWorkflowService") {}

export const layer = Layer.succeed(
  GitWorkflowService,
  partlyUnsupported<typeof members, Refused>("apps/server/src/git/GitWorkflowService.ts", "GitWorkflowService", members),
);
