import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { RepoContent } from "./Repo.ts";

/**
 * A repo as it's exported: what the user says about it and its pin, without
 * the id and times this machine gave it. `localPath` keeps the app's own
 * form (`~/Work/app`), so it carries over to another machine laid out alike.
 */
export const ExportedRepo = Schema.Struct({
  ...RepoContent.fields,
  /** Whether it's pinned to the front of the repo list. Left out, it isn't. */
  pinned: Schema.Boolean.pipe(
    Schema.withDecodingDefault(Effect.succeed(false)),
  ),
});
export type ExportedRepo = typeof ExportedRepo.Type;

/** The fields an import compares and copies, in the order they're reported. */
export const EXPORTED_REPO_FIELDS = [
  "localPath",
  "remote",
  "type",
  "emoji",
  "description",
  "tags",
  "setupCommand",
  "pinned",
] as const satisfies ReadonlyArray<keyof ExportedRepo>;

/** One of `EXPORTED_REPO_FIELDS`. */
export const ExportedRepoField = Schema.Literals(EXPORTED_REPO_FIELDS);
export type ExportedRepoField = typeof ExportedRepoField.Type;
