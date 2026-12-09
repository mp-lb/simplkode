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
      "Short label for the draft in the sidebar. Omit to let preparation name it.",
  }),
  repos: Schema.optional(Schema.Array(TrimmedNonEmptyString)).annotate({
    description:
      "Repo slugs the new chat should work on. Omit to let preparation pick.",
  }),
  worktrees: Schema.optional(Schema.Boolean).annotate({
    description:
      "Whether to work in a fresh git worktree per repo instead of the main checkout. Omit to let preparation decide.",
  }),
  tags: Schema.optional(Schema.Array(TrimmedNonEmptyString)).annotate({
    description:
      "Tags for the new chat (letters, numbers, underscores, hyphens). Omit to let preparation tag it.",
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
      "Suggested provider id (e.g. 'claude', 'opencode', 'antigravity'). Omit to use preparation or the user's default.",
  }),
  model: Schema.optional(TrimmedNonEmptyString).annotate({
    description:
      "Suggested model id. Omit to use preparation or the user's default.",
  }),
  access: Schema.optional(Access).annotate({
    description:
      "Suggested access level ('ask', 'edits', 'auto', or 'full'). Omit to use the user's default.",
  }),
  clientRequestId: Schema.optional(OrchestratorMcpClientRequestId),
});
export type CreateDraftInput = typeof CreateDraftInput.Type;
