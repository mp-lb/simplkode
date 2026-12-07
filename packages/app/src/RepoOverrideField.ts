import * as Schema from "effect/Schema";

/**
 * The repo settings a repo's `.simplkode/config.yaml` supplies and the app
 * can override. An app value left empty inherits the file's.
 */
export const REPO_OVERRIDE_FIELDS = [
  "emoji",
  "description",
  "tags",
  "setupCommand",
] as const;

/** One of `REPO_OVERRIDE_FIELDS`. */
export const RepoOverrideField = Schema.Literals(REPO_OVERRIDE_FIELDS);
export type RepoOverrideField = typeof RepoOverrideField.Type;
