import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import {
  OrchestratorMcpClientRequestId,
  TrimmedNonEmptyString,
} from "@mp-lb/simplkode-contracts";
import { Access, SESSION_TITLE_MAX_LENGTH } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";

const PROMPT_MAX_LENGTH = 120_000;

/** Input schema for the `create_draft` MCP tool. */
export const CreateDraftInput = Schema.Struct({
  prompt: TrimmedNonEmptyString.check(
    Schema.isMaxLength(PROMPT_MAX_LENGTH),
  ).annotate({
    description:
      "The first message for the new chat. Write a self-contained brief; the new chat has no parent history.",
  }),
  title: Schema.optional(
    TrimmedNonEmptyString.check(Schema.isMaxLength(SESSION_TITLE_MAX_LENGTH)),
  ).annotate({
    description:
      "Short label for the draft in the sidebar.",
  }),
  repos: Schema.optional(Schema.Array(TrimmedNonEmptyString)).annotate({
    description:
      "Repo slugs the new chat should work on.",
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
    description:
      "Provider id (e.g. 'claude', 'opencode', 'antigravity').",
  }),
  model: Schema.optional(TrimmedNonEmptyString).annotate({
    description:
      "Model id.",
  }),
  access: Schema.optional(Access).annotate({
    description:
      "Access level ('ask', 'edits', 'auto' or 'full').",
  }),
  clientRequestId: Schema.optional(OrchestratorMcpClientRequestId),
});
export type CreateDraftInput = typeof CreateDraftInput.Type;
