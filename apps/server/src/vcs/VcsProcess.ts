// Stub for T3 Code's apps/server/src/vcs/VcsProcess.ts.
// T3 runs git and forge CLIs through this. Simplcode doesn't integrate with
// git, so running one throws SimplcodeUnsupportedError.
import {
  partlyUnsupported,
  type UnsupportedMembers,
} from "@mp-lb/simplcode-shared/simplcodeUnsupported";
import * as Context from "effect/Context";
import * as Layer from "effect/Layer";

export const GIT_INDEX_LOCKED_DETAIL =
  "Git's index is locked. Wait for other Git operations to finish, then try again.";

/** Environment that keeps git from using an inherited repository; nothing to unset here. */
export const unsetInheritedRepositoryEnv = (
  _inherited: NodeJS.ProcessEnv,
  _platform: NodeJS.Platform,
): NodeJS.ProcessEnv => ({});

type Refused = "run";

export class VcsProcess extends Context.Service<
  VcsProcess,
  UnsupportedMembers<Refused>
>()("t3/vcs/VcsProcess") {}

export const layer = Layer.succeed(
  VcsProcess,
  partlyUnsupported<{}, Refused>("apps/server/src/vcs/VcsProcess.ts", "VcsProcess", {}),
);
