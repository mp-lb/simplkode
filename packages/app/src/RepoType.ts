import * as Schema from "effect/Schema";

/**
 * How and where a repo's code is stored, such as `github` (Git on GitHub).
 * Each type is specific, so the app knows how to clone, sync and link it.
 */
export const RepoType = Schema.Literals(["github"]);
export type RepoType = typeof RepoType.Type;
