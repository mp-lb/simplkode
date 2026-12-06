import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { RepoDescription } from "./RepoDescription.ts";
import { RepoEmoji } from "./RepoEmoji.ts";
import { RepoId } from "./RepoId.ts";
import { RepoSlug } from "./RepoSlug.ts";
import { RepoType } from "./RepoType.ts";
import { Tag } from "./Tag.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/** What the user says about a repo; the server keeps the times. */
export const RepoContent = Schema.Struct({
  /** Its short name, unique among repos (ignoring case). */
  slug: RepoSlug,
  /** Where it is on this machine: its checkout, or the folder itself. */
  localPath: Schema.NonEmptyString,
  /**
   * Where it's pushed to, in its type's own form, such as `acme/app` for a
   * GitHub repo; null for a type with no remote, such as a plain folder.
   * Whether it fits the type is checked when it's saved.
   */
  remote: Schema.NullOr(Schema.NonEmptyString),
  /** How and where its code is stored; `github` when left out. */
  type: RepoType.pipe(
    Schema.withDecodingDefault(Effect.succeed("github" as const)),
  ),
  /** One emoji shown beside its slug; empty for none. Left out, it's empty. */
  emoji: RepoEmoji.pipe(Schema.withDecodingDefault(Effect.succeed(""))),
  /**
   * What it is, in about a sentence, for preparation to pick repos by;
   * empty for none. Left out, it's empty.
   */
  description: RepoDescription.pipe(
    Schema.withDecodingDefault(Effect.succeed("")),
  ),
  /** The user's tags for it, in the order added, following the same rules as a session's. */
  tags: Schema.Array(Tag),
  /**
   * Shell text run in each new worktree of it before a session's agent
   * starts, such as `pnpm install`; empty for none. Left out, it's empty.
   */
  setupCommand: Schema.String.pipe(
    Schema.withDecodingDefault(Effect.succeed("")),
  ),
});
export type RepoContent = typeof RepoContent.Type;

/** A code repository the user has told the app about. */
export const Repo = Schema.Struct({
  id: RepoId,
  ...RepoContent.fields,
  /**
   * Whether the user pinned it to the front of the repo list. Kept on this
   * machine only, never in its `.simplcode/config.yaml`.
   */
  pinned: Schema.Boolean,
  createdAt: UtcTimestamp,
  updatedAt: UtcTimestamp,
});
export type Repo = typeof Repo.Type;
