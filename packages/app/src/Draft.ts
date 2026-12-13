import {
  Access,
  AttachmentId,
  ModelChoice,
  SessionId,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { DraftField } from "./DraftField.ts";
import { DraftSchedule } from "./DraftSchedule.ts";
import { RepoId } from "./RepoId.ts";
import { SessionRepo } from "./SessionRepo.ts";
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
  /**
   * The chat's label (its title once started), or null to use the start of
   * its text. The organizer picks it until the user sets it.
   */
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
  /**
   * Which of the label, tags, repos, worktrees, model and notes the user has set. The
   * organizer fills in the others as the message is written, and never
   * touches these.
   */
  userSet: Schema.Array(DraftField).pipe(
    Schema.withDecodingDefault(Effect.succeed([])),
  ),
  /**
   * When a new chat's draft comes due again, or null for a one-off. A
   * scheduled draft isn't used up by launching: it waits for its next time.
   * A reply draft is never scheduled.
   */
  schedule: Schema.NullOr(DraftSchedule).pipe(
    Schema.withDecodingDefault(Effect.succeed(null)),
  ),
});
export type DraftContent = typeof DraftContent.Type;

/**
 * A message not sent yet: a new chat's first prompt, or a reply to a chat.
 * Sending it is the sessions interface's `start` or `send`.
 */
export const Draft = Schema.Struct({
  id: Schema.NonEmptyString,
  ...DraftContent.fields,
  /**
   * For a scheduled draft, when it was last launched (or scheduled, if it
   * hasn't been since): it's due once its schedule's next time after this
   * has come. Null for a one-off.
   */
  lastLaunchedAt: Schema.NullOr(UtcTimestamp),
  /**
   * The worktrees its launches made, each with its repo, which it holds
   * until a chat takes them over (once launched) or it's deleted (when
   * they're cleaned up, as an archived chat's are). The server keeps
   * them: saving a draft leaves them alone, and a draft holding any is
   * never empty.
   */
  madeWorktrees: Schema.Array(SessionRepo),
  /**
   * The chat whose agent created it with `create_draft`, or null for one
   * the user made. Only that agent can change or delete it through
   * simplkode's tools. The server keeps it.
   */
  createdBy: Schema.NullOr(SessionId),
  /**
   * When its agent last saved it (created or changed it), or null if no
   * agent has. An open draft reloads when it changes. The server keeps it.
   */
  agentSavedAt: Schema.NullOr(UtcTimestamp),
  createdAt: UtcTimestamp,
  updatedAt: UtcTimestamp,
});
export type Draft = typeof Draft.Type;
