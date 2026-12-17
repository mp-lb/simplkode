import * as Schema from "effect/Schema";
import { ModelChoice } from "../provider/ModelChoice.ts";
import { Access } from "./Access.ts";
import { SessionId } from "./SessionId.ts";
import { SessionStatus } from "./SessionStatus.ts";

/** What a list of sessions shows about each one. */
export const Session = Schema.Struct({
  id: SessionId,
  title: Schema.String,
  status: SessionStatus,
  /** Running descendants, included on list entries when nonzero. */
  workingSubagents: Schema.optional(Schema.Int),
  /** Short descriptions of the background tasks holding this session. */
  waitReasons: Schema.optional(Schema.Array(Schema.String)),
  model: ModelChoice,
  access: Access,
  /**
   * The session this one is a subagent of, or null for a top-level session.
   * Subagent sessions stay out of `list`; their parent's transcript links them.
   */
  parentId: Schema.NullOr(SessionId),
  /**
   * Whether `send` reaches the agent. False for a harness's own subagent
   * (such as Claude's Agent tool), which only its provider drives.
   */
  takesMessages: Schema.Boolean,
  /** When the agent last finished a turn (replied, asked, or stopped), or null if it never has. */
  lastReplyAt: Schema.NullOr(Schema.String),
  /** When the user last sent it a message (not a wake or an agent's), or null if they never have. */
  lastMessagedAt: Schema.NullOr(Schema.String),
  createdAt: Schema.String,
  updatedAt: Schema.String,
});
export type Session = typeof Session.Type;
