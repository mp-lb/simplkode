import * as Schema from "effect/Schema";

/** One file or directory found inside a folder for `@` mentions. */
export const FileMatch = Schema.Struct({
  /** The searched folder's absolute path. */
  folder: Schema.NonEmptyString,
  /** Path relative to `folder`, with forward slashes. */
  path: Schema.NonEmptyString,
  kind: Schema.Literals(["file", "directory"]),
});
export type FileMatch = typeof FileMatch.Type;
