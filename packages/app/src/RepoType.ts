import * as Schema from "effect/Schema";

/** Where a repo is hosted. Only GitHub for now. */
export const RepoType = Schema.Literals(["GitHub"]);
export type RepoType = typeof RepoType.Type;
