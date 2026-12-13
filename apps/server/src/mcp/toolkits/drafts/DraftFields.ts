import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import { TrimmedNonEmptyString } from "@mp-lb/simplkode-contracts";
import { Access, SESSION_TITLE_MAX_LENGTH } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";

/** The optional draft fields `create_draft` and `update_draft` both take. */
export const DraftFields = Schema.Struct({
  title: Schema.optional(
    TrimmedNonEmptyString.check(Schema.isMaxLength(SESSION_TITLE_MAX_LENGTH)),
  ).annotate({
    description: "Short label for the draft in the sidebar.",
  }),
  repos: Schema.optional(Schema.Array(TrimmedNonEmptyString)).annotate({
    description: "Repo slugs the new chat should work on.",
  }),
  worktrees: Schema.optional(Schema.Boolean).annotate({
    description:
      "Whether to work in a fresh git worktree per repo instead of the main checkout.",
  }),
  tags: Schema.optional(Schema.Array(TrimmedNonEmptyString)).annotate({
    description:
      "Tags for the new chat (letters, numbers, underscores, hyphens).",
  }),
  notes: Schema.optional(
    Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)),
  ).annotate({
    description: `Short private notes for the user (up to ${NOTES_MAX_LENGTH} characters; the new agent never sees them).`,
  }),
  pinned: Schema.optional(Schema.Boolean).annotate({
    description: "Pin the chat once the user launches it. Default false.",
  }),
  provider: Schema.optional(TrimmedNonEmptyString).annotate({
    description: "Provider id (e.g. 'claude', 'opencode', 'antigravity').",
  }),
  model: Schema.optional(TrimmedNonEmptyString).annotate({
    description: "Model id.",
  }),
  access: Schema.optional(Access).annotate({
    description: "Access level ('ask', 'edits', 'auto' or 'full').",
  }),
});
export type DraftFields = typeof DraftFields.Type;
