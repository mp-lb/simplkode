import * as Schema from "effect/Schema";

/**
 * How and where a repo's code is stored: `github` (Git on GitHub), or
 * `folder`, a plain folder on this machine with no remote and no Git
 * needed. Each type is specific, so the app knows how to clone, sync and
 * link it.
 */
export const RepoType = Schema.Literals(["github", "folder"]);
export type RepoType = typeof RepoType.Type;
