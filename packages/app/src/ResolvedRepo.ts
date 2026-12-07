import * as Schema from "effect/Schema";
import { Repo } from "./Repo.ts";
import { RepoConfigStatus } from "./RepoConfigStatus.ts";
import { RepoOverrideField } from "./RepoOverrideField.ts";

/**
 * A repo as the app shows and uses it: its settings in effect (the app's
 * own, with empty ones filled from its `.simplcode/config.yaml`), which of
 * them the app overrides, and what the file held when last read.
 */
export const ResolvedRepo = Schema.Struct({
  ...Repo.fields,
  /** The fields set in the app, overriding the file; the rest come from the file. */
  overrides: Schema.Array(RepoOverrideField),
  /** Its `.simplcode/config.yaml` as last read off disk. */
  config: RepoConfigStatus,
});
export type ResolvedRepo = typeof ResolvedRepo.Type;
