import * as Schema from "effect/Schema";
import { RepoContent } from "./Repo.ts";
import { SyncedSettings } from "./SyncedSettings.ts";

// An explicit allowlist. No machine paths, folder repos or executable commands.
const { slug, emoji, description, tags } = RepoContent.fields;
export const CloudRepo = Schema.Struct({
  slug,
  changedAt: Schema.Int.check(
    Schema.isGreaterThan(0),
    Schema.isLessThanOrEqualTo(8640000000000000),
  ),
  // A deletion remains in the snapshot so offline devices can't restore it.
  value: Schema.NullOr(
    Schema.Struct({
      remote: Schema.String.check(
        Schema.isPattern(
          /^[A-Za-z0-9-]+\/(?!\.\.?$)(?!.*\.git$)[A-Za-z0-9._-]+$/,
        ),
      ),
      emoji,
      description,
      tags,
      pinned: Schema.Boolean,
    }),
  ),
});
export type CloudRepo = typeof CloudRepo.Type;
export const CloudSettings = Schema.Struct({
  preferences: SyncedSettings,
  repos: Schema.Array(CloudRepo).check(Schema.isMaxLength(5000)),
});
export type CloudSettings = typeof CloudSettings.Type;
