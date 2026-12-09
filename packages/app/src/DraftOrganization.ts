import { ModelChoice } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";
import { Tag } from "./Tag.ts";

/**
 * The organizer's picks for a new chat. A field is null when the user has
 * set it, so the organizer had no say; `label` is also null when the
 * message doesn't say enough to name the chat, and `model` is also null
 * when nothing asked for a particular one.
 */
export const DraftOrganization = Schema.Struct({
  label: Schema.NullOr(Schema.String),
  tags: Schema.NullOr(Schema.Array(Tag)),
  repoIds: Schema.NullOr(Schema.Array(RepoId)),
  /** Whether to work in new worktrees of the repos. */
  worktrees: Schema.NullOr(Schema.Boolean),
  /** The model to run the chat with. */
  model: Schema.NullOr(ModelChoice),
  /** Notes on what the chat is about; empty unless the user's instructions ask for them. */
  notes: Schema.NullOr(Schema.String),
});
export type DraftOrganization = typeof DraftOrganization.Type;
