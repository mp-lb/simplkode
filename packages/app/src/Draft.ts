import {
  Access,
  AttachmentId,
  ModelChoice,
  SessionId,
} from "@mp-lb/simplcode-sessions";
import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";
import { NOTES_MAX_LENGTH } from "./SessionLabels.ts";
import { Tag } from "./Tag.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/** An attachment in a draft: its upload, and what the composer shows for it. */
export const DraftAttachment = Schema.Struct({
  id: AttachmentId,
  name: Schema.String,
  kind: Schema.Literals(["image", "file"]),
});
export type DraftAttachment = typeof DraftAttachment.Type;

/** What a draft says and what it would run with; the server keeps the times. */
export const DraftContent = Schema.Struct({
  /** The chat a reply draft is for, or null for a draft of a new chat. */
  sessionId: Schema.NullOr(SessionId),
  /** A name for the draft, or null to use the start of its text. */
  title: Schema.NullOr(Schema.String),
  text: Schema.String,
  attachments: Schema.Array(DraftAttachment),
  /** The model to send with, or null for whatever is picked when it's sent. */
  model: Schema.NullOr(ModelChoice),
  /** The access level to send with, or null for whatever is picked when it's sent. */
  access: Schema.NullOr(Access),
  /** Labels for the chat it starts, applied once it's sent; a reply draft leaves them empty. */
  tags: Schema.Array(Tag),
  notes: Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)),
  pinned: Schema.Boolean,
  /** The repos the chat it starts works on; a reply draft leaves them empty. */
  repoIds: Schema.Array(RepoId),
  /** Whether the chat works in a new worktree of each repo, rather than its checkout. */
  worktrees: Schema.Boolean,
});
export type DraftContent = typeof DraftContent.Type;

/**
 * A message not sent yet: a new chat's first prompt, or a reply to a chat.
 * Sending it is the sessions interface's `start` or `send`.
 */
export const Draft = Schema.Struct({
  id: Schema.NonEmptyString,
  ...DraftContent.fields,
  createdAt: UtcTimestamp,
  updatedAt: UtcTimestamp,
});
export type Draft = typeof Draft.Type;
