import * as Schema from "effect/Schema";
import { RepoFileConfig } from "./RepoFileConfig.ts";

/** What `<repo>/.simplcode/config.yaml` currently holds on disk. */
export const RepoConfigStatus = Schema.Union([
  Schema.TaggedStruct("missing", {}),
  Schema.TaggedStruct("loaded", { config: RepoFileConfig }),
  Schema.TaggedStruct("invalid", { message: Schema.String }),
]);
export type RepoConfigStatus = typeof RepoConfigStatus.Type;
