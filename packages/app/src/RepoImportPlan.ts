import * as Schema from "effect/Schema";
import { ExportedRepoField } from "./ExportedRepo.ts";
import { RepoSlug } from "./RepoSlug.ts";

/**
 * What importing repos does (or did): repos added, repos whose fields change,
 * repos removed (only when pruning), and how many were already the same.
 * Repos are matched by slug, ignoring case.
 */
export const RepoImportPlan = Schema.Struct({
  added: Schema.Array(RepoSlug),
  updated: Schema.Array(
    Schema.Struct({ slug: RepoSlug, fields: Schema.Array(ExportedRepoField) }),
  ),
  removed: Schema.Array(RepoSlug),
  unchanged: Schema.Int,
});
export type RepoImportPlan = typeof RepoImportPlan.Type;
