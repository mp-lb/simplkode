import * as Schema from "effect/Schema";
import { RepoDescription } from "./RepoDescription.ts";
import { RepoEmoji } from "./RepoEmoji.ts";
import { RepoSlug } from "./RepoSlug.ts";
import { RepoType } from "./RepoType.ts";
import { Tag } from "./Tag.ts";

/** Where a repo's shared Simplcode settings live, relative to its checkout. */
export const REPO_CONFIG_RELATIVE_PATH = ".simplcode/config.yaml";

/**
 * Repo settings stored in `<repo>/.simplcode/config.yaml`. Every field is
 * optional; anything set in the app overrides the file.
 */
export const RepoFileConfig = Schema.Struct({
  slug: Schema.optional(RepoSlug),
  type: Schema.optional(RepoType),
  remote: Schema.optional(Schema.NullOr(Schema.NonEmptyString)),
  emoji: Schema.optional(RepoEmoji),
  description: Schema.optional(RepoDescription),
  tags: Schema.optional(Schema.Array(Tag)),
  setupCommand: Schema.optional(Schema.String),
});
export type RepoFileConfig = typeof RepoFileConfig.Type;
